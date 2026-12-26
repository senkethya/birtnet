"""R09 private inventory and once-per-hash offline image cache. Run from repo root."""
import csv
import io
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

from verify_offline import block_network, attempts

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
from PIL import TiffImagePlugin
import v07 as v

SOURCE = Path("D:/birdnet-photos")
OUT = v.ROOT / "r09/private"
INVENTORY = v.ROOT / "ai-a02-1/inventory-2"
MODEL = "e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b"
ALIASES = {
    "bended kingfisher": "Banded Kingfisher", "pie kingfisher": "Pied Kingfisher",
    "woolly-necked stork": "Asian Woolly-necked Stork",
    "blue-eared kinfisher": "Blue-eared Kingfisher", "common kinfisher": "Common Kingfisher",
    "ruddy kinfisher": "Ruddy Kingfisher", "white-throated kinfihser": "White-throated Kingfisher",
    "stork-billed kingfishe": "Stork-billed Kingfisher", "grey-headed woodpeacker": "Gray-headed Woodpecker",
    "sleder-billed gull": "Slender-billed Gull", "verditor-flycatcher": "Verditer Flycatcher",
}


def table(name, rows, fields):
    with (OUT / (name + ".csv")).open("w", encoding="utf8", newline="") as f:
        writer = csv.DictWriter(f, fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)


def key(s):
    return re.sub("[^a-z0-9]", "", s.casefold())


def inventory():
    birds = {s["id"]: s for s in v.read(v.CATALOGUE)["species"]}
    names = defaultdict(set)
    for uid, bird in birds.items():
        for field in ("englishName", "scientificName"):
            names[key(bird[field])].add(uid)
    with Path(__file__).with_name("evaluation_species.csv").open(encoding="utf-8-sig") as f:
        for item in csv.DictReader(f):
            names[key(item["folder"])].update(names[key(item["name"])])
    history = v.checked(v.OUT / "queries.json", "0222b678b797a8b47040875a877ebcd10894cd0117475842f15893c0b667c5cd")
    history += v.checked(v.OUT / "v071/quails.json", "2111d579c787f65f17a377b7a90af8c0606170453d6ff136158dffa21cca0060")
    labels, groups, paths = defaultdict(set), defaultdict(list), defaultdict(list)
    for row in history:
        h = row["sha256"]
        groups[h].append(row["group"])
        if row["target"]:
            labels[h].add(row["target"])
        row.update(origin="historical", basis="frozen", original=row["target"])
    for item in v.read(INVENTORY / "manifest.json"):
        labels[item["sha256"]].update(names[key(item["name"])])
    current = []
    for p in sorted(SOURCE.rglob("*")):
        if not p.is_file() or p.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp", ".avif", ".nef", ".cr2"}:
            continue
        rel = p.relative_to(SOURCE)
        h = v.sha256(p)
        paths[h].append(rel.as_posix())
        folder = p.parent.name.lower().split(" (")[0]
        found = names[key(ALIASES.get(folder, folder))]
        labels[h].update(found)
        current.append(dict(origin="current", group=rel.parts[0] if len(rel.parts) > 2 else "individual",
                            photo=rel.as_posix(), sha256=h, original=next(iter(found)) if len(found) == 1 else None,
                            basis="alias" if folder in ALIASES else "folder" if found else "hash"))
    rows = history + current
    for r in rows:
        h = r["sha256"]
        ids = labels[h]
        if r["origin"] == "current":
            r["target"] = next(iter(ids)) if len(ids) == 1 else None
        bird = birds.get(r["target"], {})
        r.update(english=bird.get("englishName"), scientific=bird.get("scientificName"),
                 conflict=len(ids) > 1, labels="|".join(sorted(ids)), copies=len(paths.get(h, [])),
                 partitions="|".join(groups[h]))
    fields = "origin group photo sha256 original basis target english scientific conflict labels copies partitions".split()
    table("dataset-inventory", rows, fields)
    table("dataset-overlaps", [r for r in rows if r["copies"] + len(groups[r["sha256"]]) > 1 or r["conflict"]], fields)
    table("unresolved", [r for r in rows if not r["target"] or r["conflict"]], fields)
    print("files, unique, overlap, novel", len(current), len(paths), sum(bool(groups[h]) for h in paths),
          sum(not groups[h] for h in paths), "unresolved", Counter(Path(r["photo"]).parent.name for r in current
                                                                  if not r["target"]), flush=True)
    return history, current


def pixels(path, cfg):
    if path.suffix.lower() not in {".nef", ".cr2"}:
        return v.full_frame(path, cfg)
    with path.open("rb") as f:
        header = f.read(8)
        directory = TiffImagePlugin.ImageFileDirectory_v2(header)
        f.seek(int.from_bytes(header[4:], "little" if header[:2] == b"II" else "big"))
        directory.load(f)
        v.require(directory.get(274) == 1, "Check RAW orientation")
        if path.suffix.lower() == ".cr2":
            (offset,), (size,) = directory[273], directory[279]
        else:
            previews = []
            for pos in directory[330]:
                f.seek(pos)
                sub = TiffImagePlugin.ImageFileDirectory_v2(header)
                sub.load(f)
                if 513 in sub:
                    previews.append((sub[514], sub[513]))
            size, offset = max(previews)
        f.seek(offset)
        return v.full_frame(io.BytesIO(f.read(size)), cfg)


def prepare(history, current):
    config = v.identify.MODEL_DIR / "open_clip_config.json"
    info = v.read(INVENTORY / "info.json")
    v.require(v.sha256(v.MODEL) == MODEL == info["signature"]["encoder"]
              and v.sha256(config) == info["signature"]["config"]
              and v.sha256(INVENTORY / "images.npz") == info["cache"], "Cache mismatch")
    cfg = v.read(config)["preprocess_cfg"]
    cache = {r["sha256"]: (r["image"], r["group"]) for r in history}
    with np.load(INVENTORY / "images.npz") as prior:
        for h in prior.files:
            if h not in cache:
                cache[h] = v.encode(prior[h]), "inventory-2"
    nef = v.ROOT / "ai-a01/nef"
    meta = v.read(nef / "run.json")
    v.require(meta["models"]["int8"] == MODEL, "NEF cache")
    for (_, h), value in zip(meta["files"], v.read(nef / "int8.json")["features"], strict=True):
        cache.setdefault(h, (v.encode(np.asarray(value).reshape(768)), "A01-NEF"))
    folder = OUT / "full-frame"
    folder.mkdir(exist_ok=True)
    session = None
    count = 0
    for row in current:
        h = row["sha256"]
        if h not in cache and row["target"]:
            file = folder / h
            if not file.exists():
                if session is None:
                    ort = v.quantize_image.ort
                    opts = ort.SessionOptions()
                    opts.intra_op_num_threads = 8
                    session = ort.InferenceSession(str(v.MODEL), opts, providers=["CPUExecutionProvider"])
                data = pixels(SOURCE / row["photo"], cfg)
                feature, = session.run(["embedding"], {"pixels": data[None].copy()})
                file.write_text(v.encode(feature[0]), encoding="ascii")
                count += 1
            cache[h] = file.read_text(encoding="ascii"), "R09"
        row["image"], row["cache"] = cache.get(h, (None, "unresolved"))
        if row["image"]:
            v.vector(row["image"])
        v.require(v.sha256(SOURCE / row["photo"]) == h, "Source changed")
    v.require(not attempts, "Network")
    (OUT / "queries.json").write_text(json.dumps(history + current), encoding="utf8")
    print("Encoded", count, "unique sources", Counter(cache[h][1] for h in {r["sha256"] for r in current} if h in cache))


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True, parents=True)
    data = inventory()
    if "--inventory" not in sys.argv:
        prepare(*data)
