"""AI-A06.2A. Bind private staging data or encode explicitly reviewed changes."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

from a01 import read
from a03_split import OUTPUTS, SOURCE, digest
from a03_ui import encode
from species_embeddings import release_metadata
from a06_encode import BASE, a02, combine_checked, require, torch

ROOT = OUTPUTS.parents[2]
PRIVATE = OUTPUTS / "ai-a06-2a/private"
DRAFT = ROOT / "private/research/AI-A06.2-characteristics-draft.json"
MASTER = ROOT / "data/master/birds.json"
REGION = ROOT / "data/occurrence/cambodia.json"
ORIGINAL = SOURCE / "review-1.json"
FIELDS = {"id", "scientificName", "englishName", "status", "sources", *a02.GROUPS}


def validate(row, birds):
    bird = birds.get(row["id"])
    require(set(row) == FIELDS and bird and all(row[k] == bird[k] for k in ("englishName", "scientificName")),
            "Invalid identity or fields")
    require(row["status"] in ("draft", "approved"), "Invalid status")
    for key in (*a02.GROUPS, "sources"):
        lines = row[key]
        require(isinstance(lines, list) and all(isinstance(s, str) and s.strip() for s in lines)
                and len(lines) == len(set(lines)), f"Invalid {key}")
    if row["status"] == "approved":
        require(row["sources"] and all(any(c.isalpha() for c in s) for s in row["sources"])
                and any(sum(c.isalpha() for c in s) >= 3 for g in a02.GROUPS for s in row[g]),
                "Approval needs descriptions and provenance")


def bind(drafts, birds):
    rows, issues = [], []
    for row in drafts:
        require("id" not in row and row["status"] == "draft", "Expected unbound draft")
        matches = [b for b in birds.values() if b["scientificName"] == row["scientificName"]]
        if len(matches) != 1:
            issues.append(dict(name=row["scientificName"], matches=len(matches)))
            continue
        bird = matches[0]
        entry = dict(row, id=bird["id"], englishName=bird["englishName"])
        validate(entry, birds)
        rows.append(entry)
    return rows, issues


def prepare():
    birds = {b["id"]: b for b in read(MASTER)["species"]}
    region = read(REGION)
    envelope = read(DRAFT)
    original = read(ORIGINAL)
    master = release_metadata(read(MASTER))["masterSha256"]
    require(master == region["masterSha256"] and
            digest(ORIGINAL) == "7c59ca352527ae37a2214df01f6540e1af4ca5ccd9101ea8064fb8215a707057" and
            digest(BASE) == "9c4539b48b5d61b894d6547cdb61fd05fe6b21d83b44886f21ceebd7612d2b85", "Stale baseline")
    require(len(a02.validate(original, list(birds.values()))) == 6 and
            envelope["controlSpecies"] == [{k: r[k] for k in ("id", "englishName", "scientificName")}
                                           for r in original], "Control mismatch")
    require(envelope["reviewStatus"] == "draft" and len(envelope["newSpecies"]) == 24, "Expected 24 drafts")
    drafts, issues = bind(envelope["newSpecies"], birds)
    entries = original + drafts
    require(len({r["id"] for r in entries}) == len(entries), "Duplicate UUID")
    base = dict(version=envelope["version"], source=digest(DRAFT), original=digest(ORIGINAL),
                vectors=digest(BASE), master=master, region=digest(REGION))
    return dict(base=base, entries=entries, issues=issues), birds, set(region["verifiedRecorded"])


def changes(export, seed, birds, eligible):
    require(export["base"] == seed["base"], "Wrong dataset")
    initial = {r["id"]: r for r in seed["entries"]}
    seen, selected = set(), []
    for entry in export["entries"]:
        validate(entry, birds)
        key = entry["id"]
        require(key not in seen, "Repeated UUID")
        seen.add(key)
        if entry["status"] == "approved" and entry != initial.get(key):
            if key not in eligible:
                print("Skipped ineligible", entry["englishName"])
            else:
                selected.append(entry)
    require(initial.keys() <= seen, "Incomplete backup")
    return selected


def write_new(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and path.read_bytes() == text.encode():
        return
    with path.open("xb") as stream:
        stream.write(text.encode())


@torch.inference_mode()
def build(source, seed, birds, eligible):
    edits = changes(read(source), seed, birds, eligible)
    require(edits, "No eligible reviewed changes")
    encoder = a02.encoder()
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    rows = []
    for entry in edits:
        packed, audit = combine_checked(entry, tokenizer)
        _, vectors = a02.prototypes(packed, torch.zeros(768), encoder, False, False, 1)
        rows.append(dict(id=entry["id"], characteristic=encode(vectors[0]),
                         tokens={g: [i["tokens"] for i in prompts] for g, prompts in audit.items()}))
    source_hash = digest(source)
    version = "V02-" + source_hash[:16]
    model = read(Path(__file__).with_name("checksums.json"))["open_clip_model.safetensors"]
    payload = json.dumps(dict(version=version, source=source_hash, revision=a02.identify.REVISION,
                              model=model, rows=rows), separators=(",", ":"))
    path = PRIVATE / (version + ".json")
    write_new(path, json.dumps(dict(payload=payload, checksum=hashlib.sha256(payload.encode()).hexdigest())))
    print(path, len(rows), digest(path))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--encode", type=Path)
    args = parser.parse_args()
    seed, birds, eligible = prepare()
    if args.encode:
        build(args.encode, seed, birds, eligible)
    else:
        target = PRIVATE / "stage.json"
        write_new(target, json.dumps(seed, separators=(",", ":")))
        for row in seed["entries"]:
            print(row["englishName"], row["status"], "eligible" if row["id"] in eligible else "excluded")
        print(seed["issues"], target, digest(target))
