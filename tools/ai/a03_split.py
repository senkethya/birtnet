"""AI-A03.1 visual review, frozen independently of all scores."""
import csv
import hashlib
import json
from pathlib import Path

OUTPUTS = Path(__file__).resolve().parent / "outputs"
ROOT = OUTPUTS / "ai-a03-1"
SOURCE = OUTPUTS / "ai-a02-1"
INVENTORY = SOURCE / "inventory-2"
SPLIT = ROOT / "split.json"

# Zero-based review sheet positions, grouped in pinned review UUID order.
SELECTED = {7, 13, 34, 43, 63, 82}
POOL = {*range(5, 15), 29, 32, 33, 34, 35, *range(42, 48),
        *range(60, 65), *range(77, 84)}
EXCLUDE = {41: "Possible shared boulder scene with reference series",
           73: "Alternate edit of 74", 78: "Alternate edit of 79"}
GROUPS = [(5, "Dwarf screenshots"), (10, "Dwarf perch burst"),
          (15, "Banded branch burst"), (16, "Banded isolated frame"),
          (29, "Banded screenshots"), (38, "Stork screenshots"),
          (42, "Blue 34xx-35xx"), (48, "Blue 49xx-51xx"),
          (59, "Blue 60xx-63xx"), (60, "Blue later frame"),
          (72, "Bar screenshots"), (73, "Fairy early frame"),
          (75, "Fairy 1390"), (77, "Fairy frontal views"),
          (81, "Fairy 1942-2097"), (84, "Fairy later views")]


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def prepare():
    manifest = INVENTORY / "manifest.json"
    review = SOURCE / "review-1.json"
    if (digest(manifest) != "af77e8f1cfad1cc338a0792d5328a12c9b89de1dfe652c4797874954b6e6886b"
            or digest(review) != "7c59ca352527ae37a2214df01f6540e1af4ca5ccd9101ea8064fb8215a707057"):
        raise ValueError("Inventory or review ordering changed. Repeat visual review.")
    source = json.loads(manifest.read_text("utf8"))
    photos = [r for s in json.loads(review.read_text("utf8")) for r in source if r["id"] == s["id"]]
    if len(photos) != 84 or len({r["sha256"] for r in photos}) != 84:
        raise ValueError("Missing or duplicate photo")
    rows = []
    for i, photo in enumerate(photos):
        if digest(Path(photo["path"])) != photo["sha256"]:
            raise ValueError("Source changed")
        group = next(label for end, label in GROUPS if i < end)
        role = "reserve" if i in POOL else "evaluation"
        if i in SELECTED:
            role = "reference"
        if i in EXCLUDE:
            role = "excluded"
        review_note = "Verify field origin" if "screenshots" in group else "Confirm encounter date/site"
        if group.startswith(("Blue ", "Fairy ")):
            review_note = "Possibly same individual/site across series"
        rows.append(dict(index=i, id=photo["id"], english=photo["english"], path=photo["path"],
                         sha256=photo["sha256"], role=role, group=group, reason=EXCLUDE.get(i, ""),
                         owner_review=review_note, cross_screen_links=[]))
    lookup = {r["path"]: r for r in rows}
    for pair in json.loads((INVENTORY / "pairs.json").read_text("utf8")):
        a, b = lookup.get(pair["first"]), lookup.get(pair["second"])
        if not a or not b or "excluded" in (a["role"], b["role"]):
            continue
        if (a["role"] == "evaluation") != (b["role"] == "evaluation"):
            if pair["reason"] != "sequence" or not all("screenshots" in r["group"] for r in (a, b)):
                raise ValueError("Related camera frames or near duplicates cross split")
            a["cross_screen_links"].append(b["index"])
            b["cross_screen_links"].append(a["index"])
    return json.dumps(rows, indent=2, ensure_ascii=False).encode("utf8")


if __name__ == "__main__":
    data = prepare()
    ROOT.mkdir(exist_ok=True)
    if SPLIT.exists() and SPLIT.read_bytes() != data:
        raise ValueError("Refusing to replace frozen split")
    if not SPLIT.exists():
        SPLIT.write_bytes(data)
    rows = json.loads(data)
    with (ROOT / "split.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
    print("Frozen split SHA-256", digest(SPLIT))
