"""Prepare V07 private probes and queries. Run from repository root."""
import json
import sys
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
from PIL import ImageOps, Image
import a02
import identify
import quantize_image
from a01 import read, sha256, ASSETS
from a03_ui import encode
from prompt_lab import independent
from species_embeddings import require
from v05_controlled import ROOT, frozen, vector

OUT = ROOT / "v07/private"
CATALOGUE = ASSETS / "birds.json"
MODEL = ASSETS / "encoder.onnx"
VERSION = "V07-taxonomic-vocabulary-1"


def write(name, value):
    with (OUT / name).open("x", encoding="utf8") as stream:
        json.dump(value, stream, allow_nan=False, ensure_ascii=False)


def prompts(birds):
    orders = {o["id"]: o["scientificName"] for o in birds["orders"]}
    families = {f["id"]: f for f in birds["families"]}
    rows, hashes = {}, {}
    for kind, collection, count in [("family", "families", 93), ("genus", "genera", 352)]:
        path = ROOT.parent / f"private/characteristics/V07-{kind}-vocabulary.json"
        vocab = read(path)
        hashes[kind] = sha256(path)
        require(vocab["catalogue"]["sha256"] == sha256(CATALOGUE) and vocab["version"] == VERSION
                and vocab["status"] == "experimental-approved", "Stale vocabulary")
        entries = {v["id"]: v for v in vocab[collection]}
        require(len(entries) == len(vocab[collection]) == len(birds[collection]) == count, "Coverage")
        for taxon in birds[collection]:
            uid = taxon["id"]
            item = entries[uid]
            family = taxon if kind == "family" else families[taxon["familyId"]]
            f = family["scientificName"]
            order = orders[family["orderId"]]
            require(item["scientificName"] == taxon["scientificName"] and
                    item["orderId"] == family["orderId"] and item["orderScientificName"] == order,
                    "Taxonomy conflict")
            if kind == "family":
                common = item["commonGroup"]
                parts = [[f], [common], [f, common], [order, f, common]]
            else:
                members = sorted(s["id"] for s in birds["species"] if s["genusId"] == uid)
                require(item["familyId"] == family["id"] and item["familyScientificName"] == f
                        and sorted(item["memberSpeciesIds"]) == members, "Parent conflict")
                g, context = taxon["scientificName"], item["familyContext"]
                parts = [[g], [f, g], [f, context, g], [order, f, context, *item["commonGroups"], g]]
            for i, fields in enumerate(parts, 1):
                prompt = ", ".join(dict.fromkeys(fields))
                rows.setdefault(kind[0].upper() + "0" + str(i), []).append(
                    dict(id=uid, name=taxon["scientificName"], family=f, prompt=prompt))
    return rows, hashes


def prepare_text(birds):
    rows, hashes = prompts(birds)
    texts = sorted({r["prompt"] for group in rows.values() for r in group})
    tokenizer = identify.open_clip.get_tokenizer(f"local-dir:{identify.MODEL_DIR}")
    encoder = a02.encoder()
    vectors = {}
    for start in range(0, len(texts), 64):
        batch = texts[start:start+64]
        result = independent(batch, tokenizer, encoder)
        for text, row in zip(batch, result["rows"], strict=True):
            require(row["vector"] is not None, "Context overflow: " + text)
            vectors[text] = row
    write("v07.json", dict(version=VERSION, revision=identify.REVISION, catalogue=sha256(CATALOGUE),
                           sources=hashes, context=tokenizer.context_length, rows=rows, vectors=vectors))
    print(len(texts), "distinct prompts, longest", max(v["tokens"] for v in vectors.values()), flush=True)


def checked(path, digest):
    require(sha256(path) == digest, "Changed input " + str(path))
    return read(path)


def frozen_queries():
    inputs = {c["sha256"]: c for c in frozen("inputs")["cases"]}
    groups = checked(ROOT / "v06-3/private/run-1/replay-1/cases.json",
                     "852622e20de8b8dfcd4cc3ea10ee18c4b0756ca909a0245b59596dcb4b8bbaaa")
    controls = checked(ROOT / "ai-a06-1/verified/replay-2/private/queries.json",
                       "6b027e16b1a51884f498d115160474c017fd018720c46e0371d47a5fb2cfef84")
    queries = []
    for group, cases in groups.items():
        for c in cases:
            key = c["sha256"]
            require(inputs[key]["target"] == c["target"], "Changed target")
            image = inputs[key]["image"] or controls[key]
            vector(image)
            queries.append(dict(group=group, photo=str(c["index"]), target=c["target"], sha256=key, image=image))
    require(len(queries) == len({q["sha256"] for q in queries}) == 190, "Frozen split")
    return queries


def full_frame(path, cfg):
    with identify.load_image(path) as image:
        fit = ImageOps.contain(image, (224, 224), method=Image.Resampling.BICUBIC)
        w, h = fit.size
        x, y = (224-w)//2, (224-h)//2
        frame = np.zeros((224, 224, 3), dtype=np.float32)
        frame[y:y+h, x:x+w] = ((np.asarray(fit, np.float32)/255 - np.array(cfg["mean"], np.float32))
                                / np.array(cfg["std"], np.float32))
        return frame.transpose(2, 0, 1)


def prepare_images(birds):
    queries = frozen_queries()
    require(not (OUT / "queries.json").exists(), "Existing queries preserved. Reuse them for replay.")
    cfg = read(identify.MODEL_DIR / "open_clip_config.json")["preprocess_cfg"]
    require(sha256(MODEL) == read(ROOT / "beta-01e-int8/verification.json")["graph"]["sha256"], "Encoder")
    files, pending = {}, {}
    for group in ("Kingfishers", "owls"):
        root = Path("D:/birdnet-photos") / group
        for path in sorted(p for p in root.rglob("*") if p.is_file()):
            key = sha256(path)
            files[path] = key
            matches = [s["id"] for s in birds["species"] if s["englishName"].casefold() == path.parent.name.casefold()]
            require(len(matches) == 1 or (group == "Kingfishers" and path.parent == root), "Check " + str(path))
            queries.append(dict(group=group, photo=path.relative_to(root).as_posix(), sha256=key,
                                target=matches[0] if matches else None))
            pending[key] = path
    cache_path = OUT / "external.json"
    cache = read(cache_path) if cache_path.exists() else {}
    require(not cache or set(cache) == set(pending), "Check external cache")
    if not cache:
        batch = np.stack([full_frame(p, cfg) for p in pending.values()]).copy()
        features = quantize_image.benchmark(MODEL, batch)["features"]
        cache = {key: encode(np.array(row[0])) for key, row in zip(pending, features, strict=True)}
        write("external.json", cache)
    for q in queries[190:]:
        q["image"] = cache[q["sha256"]]
        vector(q["image"])
    require(all(sha256(p) == h for p, h in files.items()), "Photo changed")
    write("queries.json", queries)
    print(len(queries), "queries", len(files), "external files", flush=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    catalogue = read(CATALOGUE)
    if "images" in sys.argv:
        prepare_images(catalogue)
    if "text" in sys.argv:
        prepare_text(catalogue)
    require(not attempts, "Network attempt")
