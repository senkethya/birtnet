"""Build private AI-A01 split proposals without moving any source files."""
import itertools
import re
from collections import Counter
from pathlib import Path

import numpy as np

from a01 import REF, TEST, PRIORITY, evaluate, photo, quant, read, save, sha256, text

OUT = quant.OUTPUTS / "ai-a01"


def inventory():
    master = read(text.MASTER)
    names = {s["scientificName"]: s for s in master["species"]}
    folders = {f.casefold(): names[r["name"]] for f, r in evaluate.read_mapping(evaluate.MAPPING).items()}
    folders.update({s["englishName"].casefold(): s for s in master["species"]})
    folders["sleder-billed gull"] = folders["slender-billed gull"]
    items = []
    for root in (TEST, REF):
        for path in sorted(p for p in root.rglob("*") if p.is_file() and
                           p.suffix.lower() in evaluate.EXTENSIONS | {".nef"}):
            species = folders[path.parent.name.casefold()]
            name = species["englishName"]
            with photo(path) as image:
                gray = np.asarray(image.convert("L").resize((9, 8)))
                bits = np.packbits(gray[:, 1:] > gray[:, :-1])
            split = "evaluation" if root == TEST else "reference"
            if name in PRIORITY:
                split = "validation"
            if name in ("Slender-billed Gull", "Yellow-browed Warbler"):
                split = "review"
            items.append(dict(path=str(path), id=species["id"], english=name, name=species["scientificName"],
                              sha256=sha256(path), dhash=bits.tobytes().hex(), split=split,
                              source="test" if root == TEST else "photos"))
    return items


def sequence(item):
    stem = Path(item["path"]).stem.lower()
    if stem.startswith("screenshot"):
        return "screenshots", 0
    found = re.match(r"([a-z_]+)([0-9]{4,})", stem)
    if found:
        return found[1], int(found[2])
    return "", -1


def review(items):
    pairs = []
    for a, b in itertools.combinations(items, 2):
        distance = (int(a["dhash"], 16) ^ int(b["dhash"], 16)).bit_count()
        camera, n = sequence(a)
        other, m = sequence(b)
        if a["sha256"] == b["sha256"]:
            text.require(a["id"] == b["id"], "Conflicting duplicate labels")
            b["split"] = "quarantine"
            reason = "identical"
        elif distance <= 6:
            reason = "visual"
        elif a["id"] == b["id"] and camera and camera == other and abs(n - m) <= 100:
            reason = "sequence"
        else:
            continue
        pairs.append(dict(first=a["path"], second=b["path"], reason=reason, distance=distance))
    return pairs


if __name__ == "__main__":
    items = inventory()
    pairs = review(items)
    save(OUT / "manifest.json", items)
    save(OUT / "pairs.json", pairs)
    print(Counter(x["split"] for x in items), Counter(x["reason"] for x in pairs))
    print(Counter(x["english"] for x in items if x["source"] == "photos" and x["split"] != "quarantine"))
    print("Historical hash", evaluate.dataset_hash(evaluate.inventory(TEST, evaluate.read_mapping(evaluate.MAPPING)), TEST))
