"""Prepare a private AI-A02.1 inventory and cache of normalized INT8 image vectors."""
import sys
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
from open_clip.transform import PreprocessCfg, image_transform_v2

import a01 as base
from a01_inventory import OUT as BASELINE, review
from species_embeddings import require

ROOT = base.quant.OUTPUTS / "ai-a02-1"
SPECIES = (*base.PRIORITY, "Stork-billed Kingfisher", "Bar-bellied Pitta", "Fairy Pitta")
ENCODER = base.ASSETS / "encoder.onnx"


def folder(name):
    require(name.replace("-", "").isalnum(), "Use a local run name with letters, digits and hyphens")
    return ROOT / name


def inventory(master, previous):
    known = {Path(i["path"]): i for i in previous}
    names = {s["englishName"].casefold(): s for s in master["species"]}
    names["stork-billed kingfishe"] = names["stork-billed kingfisher"]
    items = []
    for root in (base.TEST, base.REF):
        for path in sorted(root.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in base.evaluate.EXTENSIONS | {".nef"}:
                continue
            digest = base.sha256(path)
            old = known.get(path)
            if old and old["sha256"] == digest:
                items.append(dict(old))
                continue
            bird = names.get(path.parent.name.casefold())
            require(bird and bird["englishName"] in SPECIES, f"Review changed folder {path.parent.name}")
            with base.photo(path) as image:
                gray = np.asarray(image.convert("L").resize((9, 8)))
                bits = np.packbits(gray[:, 1:] > gray[:, :-1])
            items.append(dict(path=str(path), sha256=digest, dhash=bits.tobytes().hex(),
                              id=bird["id"], english=bird["englishName"], name=bird["scientificName"],
                              split="exploratory", source="photos" if root == base.REF else "test",
                              checkLabel=path.parent.name.casefold() != bird["englishName"].casefold()))
    return items


def signature():
    config = base.identify.MODEL_DIR / "open_clip_config.json"
    digest = base.sha256(config)
    require(digest == base.read(base.quant.HERE / "checksums.json")[config.name], "Bad transform")
    return dict(encoder=base.sha256(ENCODER), config=digest, preprocessing="AI-A01", ort=base.quant.ort.__version__)


def cached(key):
    vectors = {}
    for source in (BASELINE, BASELINE / "nef"):
        run = base.read(source / "run.json")
        if run["models"]["int8"] == key["encoder"] and run["ort"] == key["ort"]:
            features = base.read(source / "int8.json")["features"]
            for (_, digest), feature in zip(run["files"], features, strict=True):
                vectors[digest] = np.asarray(feature[0], dtype=np.float32)
    return vectors


def encode(missing):
    config = base.read(base.identify.MODEL_DIR / "open_clip_config.json")
    transform = image_transform_v2(PreprocessCfg(size=224, **config["preprocess_cfg"]), is_train=False)
    batch = []
    for path in missing.values():
        with base.photo(path) as image:
            batch.append(transform(image).numpy())
    result = base.quant.benchmark(ENCODER, np.stack(batch))
    return np.asarray(result["features"], dtype=np.float32)[:, 0]


def prepare(out, previous=BASELINE):
    master, manifest, rows = base.package()
    key = signature()
    require(key["encoder"] == base.read(base.quant.OUTPUTS / "beta-01e-int8/verification.json")["graph"]["sha256"],
            "Unexpected INT8 encoder")
    prior = base.read(previous / "manifest.json")
    items = inventory(master, prior)
    pairs = review(items)
    eligible = {row["speciesId"] for row in rows}
    targets = {s["id"] for s in master["species"] if s["englishName"] in SPECIES}
    require(len(targets) == 6 and targets <= eligible, "Research candidate drift")
    vectors = cached(key)
    if previous != BASELINE:
        info = base.read(previous / "info.json")
        if info["signature"] == key:
            require(info["cache"] == base.sha256(previous / "images.npz"), "Prior cache changed")
            with np.load(previous / "images.npz") as old:
                vectors.update(old)
    selected = {i["sha256"]: Path(i["path"]) for i in items
                if i["split"] != "quarantine" and (i["source"] == "test" or i["id"] in targets)}
    missing = {h: p for h, p in selected.items() if h not in vectors}
    out.mkdir(parents=True)
    print("Images", len(items), "reuse", len(selected) - len(missing), "encode", len(missing))
    if missing:
        vectors.update(zip(missing, encode(missing), strict=True))
    require(not attempts, "Network attempted")
    used = {digest: vectors[digest] for digest in selected}
    for v in used.values():
        require(v.shape == (768,) and abs(np.linalg.norm(v) - 1) < 1e-5, "Invalid image vector")
    np.savez(out / "images.npz", **used)
    base.save(out / "manifest.json", items)
    base.save(out / "pairs.json", pairs)
    base.save(out / "info.json", dict(signature=key, master=manifest["masterSha256"],
              cache=base.sha256(out / "images.npz"), encoded=list(missing),
              removed=sorted({i["path"] for i in prior} - {i["path"] for i in items})))


if __name__ == "__main__":
    prepare(folder(sys.argv[1]), folder(sys.argv[2]) if len(sys.argv) > 2 else BASELINE)
