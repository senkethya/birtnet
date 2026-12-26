"""V07.1 additions only. Never rewrite the frozen V07 files."""
import json
import sys
from pathlib import Path

from verify_offline import attempts, block_network
if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import v07 as base
from v07 import identify, read, sha256, require, vector

OUT = base.OUT / "v071"
ROOT = Path("D:/birdnet-photos/quails")


def write(name, obj):
    with (OUT / name).open("x", encoding="utf8") as f:
        json.dump(obj, f, ensure_ascii=False, allow_nan=False)


def additions(birds, pack):
    rows, hashes = base.prompts(birds)
    require(rows == pack["rows"] and hashes == pack["sources"], "Baseline changed")
    vocab = read(base.ROOT.parent / "private/characteristics/V07-genus-vocabulary.json")
    groups = {x["id"]: list(dict.fromkeys(t for t in x.get("commonGroups", []) if t.strip()))
              for x in vocab["genera"]}
    missing = [x["name"] for x in rows["G01"] if not groups.get(x["id"])]
    require(not missing, f"Missing genus vocabulary: {missing}")
    extra = {"G05": [], "G06": [], "G07": []}
    orders = {x["id"]: x["scientificName"] for x in birds["orders"]}
    parents = {x["scientificName"]: orders[x["orderId"]] for x in birds["families"]}
    for row in rows["G01"]:
        g, f = row["name"], row["family"]
        o, terms = parents[f], groups[row["id"]]
        fields = [[o, f, *terms, g], [f, *terms, g], [o, f, g, *terms]]
        for key, parts in zip(extra, fields, strict=True):
            extra[key].append({**row, "prompt": ", ".join(dict.fromkeys(parts))})
    texts = {r["prompt"] for batch in extra.values() for r in batch}
    new = sorted(texts - pack["vectors"].keys())
    tokenizer = identify.open_clip.get_tokenizer(f"local-dir:{identify.MODEL_DIR}")
    lengths = {s: len(tokenizer.encode(s)) + 2 for s in texts | pack["vectors"].keys()}
    overflow = [s for s, size in lengths.items() if size > tokenizer.context_length]
    require(not overflow, f"Token overflow: {overflow}")
    vectors = {}
    with base.a02.torch.inference_mode():
        encoder = base.a02.encoder()
        for start in range(0, len(new), 64):
            chunk = new[start:start+64]
            batch = base.independent(chunk, tokenizer, encoder)
            vectors.update(zip(chunk, batch["rows"], strict=True))
    for text, item in (pack["vectors"] | vectors).items():
        require(item["tokens"] == lengths[text] and item["vector"], "Invalid text encoding")
    stats = dict(missing=missing, overflow=overflow, encoded=len(new), reused=len(texts)-len(new),
                 assignments=sum(map(len, extra.values())), context=tokenizer.context_length)
    print(stats, flush=True)
    write("extra.json", dict(version="V07.1", base=sha256(base.OUT/"v07.json"),
                             rows=extra, vectors=vectors, stats=stats))


def quails(birds):
    frozen = base.checked(base.OUT / "queries.json",
                          "0222b678b797a8b47040875a877ebcd10894cd0117475842f15893c0b667c5cd")
    cache = {q["sha256"]: q["image"] for q in frozen if q["group"] in ("owls", "Kingfishers")}
    files = sorted(p for p in ROOT.rglob("*") if p.is_file() and
                   p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"})
    require(files, "Missing Quails")
    hashes = {p: sha256(p) for p in files}
    pending = {h: p for p, h in hashes.items() if h not in cache}
    if pending:
        require(sha256(base.MODEL) == read(base.ROOT / "beta-01e-int8/verification.json")["graph"]["sha256"],
                "Encoder changed")
        cfg = read(identify.MODEL_DIR / "open_clip_config.json")["preprocess_cfg"]
        batch = np.stack([base.full_frame(p, cfg) for p in pending.values()]).copy()
        features = base.quantize_image.benchmark(base.MODEL, batch)["features"]
        cache.update({key: base.encode(np.array(row[0])) for key, row in zip(pending, features, strict=True)})
    queries = []
    for path, key in hashes.items():
        names = {path.parent.name.casefold(), path.stem.casefold()}
        ids = [s["id"] for s in birds["species"] if s["englishName"].casefold() in names]
        require(sha256(path) == key, "Source changed")
        vector(cache[key])
        queries.append(dict(group="Quails", photo=path.relative_to(ROOT).as_posix(), sha256=key,
                            target=ids[0] if len(ids) == 1 else None, image=cache[key]))
    print(len(queries), "photos", len(pending), "new embeddings", flush=True)
    write("quails.json", queries)


def verify(run, pack):
    extra = read(OUT / "extra.json")
    rows = pack["rows"] | extra["rows"]
    vectors = pack["vectors"] | extra["vectors"]
    queries = read(base.OUT / "queries.json") + read(OUT / "quails.json")
    max_error = 0
    for group in dict.fromkeys(q["group"] for q in queries):
        photos = [q for q in queries if q["group"] == group]
        replay = read(OUT / run / (group + ".json"))
        require(replay["photos"] == [q["sha256"] for q in photos], "Photo order")
        images = np.stack([vector(q["image"]) for q in photos])
        scores = {}
        for key in [*rows, "G08"]:
            probes = rows["G02" if key == "G08" else key]
            if key == "G08":
                require([p["id"] for p in probes] == [p["id"] for p in rows["G06"]], "Genus alignment")
                scores[key] = (scores["G02"] + scores["G06"]) / 2
            else:
                scores[key] = images @ np.stack([vector(vectors[p["prompt"]]["vector"]) for p in probes]).T
            for values, result in zip(scores[key], replay["rankings"][key], strict=True):
                families, genera = {}, {}
                for p, score in zip(probes, values, strict=True):
                    f = p["family"]
                    families[f] = max(families.get(f, -np.inf), score)
                    genera[p["name"]] = score
                for field, lookup in [("families", families), ("genera", genera if key.startswith("G") else {})]:
                    ranked = result[field]
                    require({name for name, _ in ranked} == set(lookup), "Coverage mismatch")
                    require(all(a[1] >= b[1] for a, b in zip(ranked, ranked[1:])), "Ranking order")
                    for name, value in ranked:
                        max_error = max(max_error, abs(lookup[name] - value))
    require(max_error < 1e-10, "Score mismatch")
    print("Maximum Python vs TypeScript difference", max_error)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    master = read(base.CATALOGUE)
    baseline = base.checked(base.OUT / "v07.json", "3170f0841b8b5778546340d154f1586e25c3122445c65e0eeaf17faf3ae4880b")
    if "images" in sys.argv and not (OUT / "quails.json").exists():
        quails(master)
    if "text" in sys.argv and not (OUT / "extra.json").exists():
        additions(master, baseline)
    if "verify" in sys.argv:
        verify(sys.argv[-1], baseline)
    require(not attempts, "Network attempt")
