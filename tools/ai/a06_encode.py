"""AI-A06.1. Encode only the approved kingfisher updates with historical V02."""
import sys
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import torch

import a02
from a01 import ASSETS, read, save
from a02_representations import combine
from a03 import PREVIOUS
from a03_five import frozen
from a03_split import OUTPUTS, SOURCE, SPLIT, digest
from a03_ui import encode
from species_embeddings import require

ROOT = OUTPUTS / "ai-a06-1"
REVIEW = ROOT / "review-kingfishers-v1.json"
INPUT = "1fc2aea4f3773ef9be49911d221d7302cb425c96b3cc8bb0544125c1283d58b2"
BASE = PREVIOUS / "V02.npz"


def validate(original, updates, birds):
    approved = a02.validate(original, birds)
    wanted = {key for key, row in approved.items() if row["englishName"].endswith("Kingfisher")}
    require(len(approved) == 6 and len(updates) == len(wanted) == 3
            and {row["id"] for row in updates} == wanted, "Expected three kingfisher UUIDs")
    merged = [row for row in original if row["id"] not in wanted] + updates
    require(len(a02.validate(merged, birds)) == 6, "Expected approved input")


def combine_checked(entry, tokenizer):
    combined, audit = dict(entry), {}
    for group in a02.GROUPS:
        chunks = combined[group] = combine(entry[group], tokenizer)
        audit[group] = []
        for chunk in chunks:
            ids = [tokenizer.sot_token_id, *tokenizer.encode(chunk), tokenizer.eot_token_id]
            require(len(ids) <= tokenizer.context_length and tokenizer([chunk])[0].tolist()[:len(ids)] == ids,
                    "Truncated description")
            audit[group].append(dict(text=chunk, tokens=len(ids)))
    return combined, audit


def overlap(entries):
    selection = frozen()
    refs = {p["sha256"] for group in selection["references"].values() for p in group["photos"]}
    matches = []
    for row in entries:
        for source in row["sources"]:
            if not source.startswith("User-provided photograph "):
                continue
            name = source.removeprefix("User-provided photograph ")
            for photo in read(SPLIT):
                path = Path(photo["path"])
                if row["id"] != photo["id"] or path.stem != Path(name).stem:
                    continue
                checksum = photo["sha256"]
                role = "reference" if checksum in refs else "query" if checksum in selection["queries"] else "unused"
                cited = path.with_suffix(Path(name).suffix)
                matches.append(dict(source=name, index=photo["index"], role=role, frozenHash=checksum,
                                    originalVerified=path.exists() and digest(path) == checksum,
                                    citedHash=digest(cited) if cited.exists() else None))
    return matches


@torch.inference_mode()
def run(name):
    out = ROOT / name
    require(name.replace("-", "").isalnum() and not out.exists(), "Choose a fresh name")
    original = read(SOURCE / "review-1.json")
    updates = read(REVIEW)
    validate(original, updates, read(ASSETS / "birds.json")["species"])
    require(digest(REVIEW) == INPUT and digest(SOURCE / "review-1.json") == read(PREVIOUS / "audit.json")["review"]
            and digest(BASE) == "9c4539b48b5d61b894d6547cdb61fd05fe6b21d83b44886f21ceebd7612d2b85",
            "Review or V02 checksum mismatch")
    with np.load(BASE) as data:
        vectors = dict(data)
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    encoder = a02.encoder()
    audit, rows = {}, []
    for entry in updates:
        key = entry["id"]
        packed, audit[key] = combine_checked(entry, tokenizer)
        _, value = a02.prototypes(packed, torch.zeros(768), encoder, False, False, 1)
        require(not np.array_equal(value, vectors[key]), "Expected changed vector")
        vectors[key] = value.astype(np.float64)
        rows.append(dict(id=key, scientificName=entry["scientificName"], characteristic=encode(value[0]),
                         descriptions={g: packed[g] for g in a02.GROUPS if packed[g]}))
    require(not attempts, "Unexpected network access")
    sources = overlap(updates)
    private = out / "private"
    private.mkdir(parents=True)
    np.savez(out / "V02.npz", **vectors)
    save(out / "audit.json", dict(review=INPUT, context=tokenizer.context_length, prompts=audit, sources=sources))
    asset = private / "kingfishers.json"
    save(asset, dict(version="Refined Kingfishers V1", review=INPUT, base=digest(BASE), rows=rows))
    for path in (asset, out / "V02.npz"):
        print(path, path.stat().st_size, digest(path))


if __name__ == "__main__":
    run(sys.argv[1])
