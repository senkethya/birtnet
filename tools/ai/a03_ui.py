"""Package frozen AI-A03.3 vectors for local development. No encoding."""
import argparse
import base64
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

from a03_split import INVENTORY, SOURCE, SPLIT, digest
from a03_five import OUT, SELECTION, frozen
from a03 import PREVIOUS, SPLIT_ID, partition, stage
from a01 import ASSETS, photo, read
from species_embeddings import require


def encode(vector):
    require(vector.shape == (768,) and abs(np.linalg.norm(vector) - 1) < 1e-5, "Invalid vector")
    return base64.b64encode(vector.astype("<f4").tobytes()).decode("ascii")


def prepare(previews):
    require(digest(SPLIT) == SPLIT_ID, "Wrong frozen split")
    path = PREVIOUS / "V02.npz"
    require(digest(path) == "9c4539b48b5d61b894d6547cdb61fd05fe6b21d83b44886f21ceebd7612d2b85",
            "V02 mismatch")
    ids, names, records, images, _, approved = stage.inputs()
    _, queries = partition(read(SPLIT), approved)
    groups = frozen()["references"]
    by_hash = {r["sha256"]: (r["expected_id"], v) for r, v in zip(records, images, strict=True)}
    manifest = read(ASSETS / "embeddings.json")
    meta = dict(version="AI-A03.3", selection=SELECTION, split=SPLIT_ID, model=manifest["model"],
                revision=manifest["revision"], dataset=manifest["datasetVersion"],
                master=manifest["masterSha256"], embeddings=manifest["sha256"],
                encoder=read(INVENTORY / "info.json")["signature"]["encoder"])
    out = OUT / "private"
    out.mkdir(exist_ok=True)
    rows = []
    with np.load(path) as traits:
        for entry in read(SOURCE / "review-1.json"):
            key = entry["id"]
            references = []
            for ref in groups[key]["photos"]:
                checksum = ref["sha256"]
                species, vector = by_hash[checksum]
                require(species == key and key in ids and names[key] == ref["english"]
                        and entry["status"] == "approved", "Identity mismatch")
                references.append(dict(referenceId=checksum, index=ref["index"], vector=encode(vector)))
                if previews:
                    source = Path(ref["path"])
                    require(digest(source) == checksum, "Changed reference photo")
                    with photo(source) as original:
                        image = ImageOps.exif_transpose(original).convert("RGB")
                        image.thumbnail((320, 320), Image.Resampling.LANCZOS)
                        image.info.clear()
                        image.save(out / (checksum + ".webp"), quality=80)
            descriptions = {g: entry[g] for g in ("general", "male", "female", "juvenile") if entry[g]}
            rows.append(dict(id=key, scientificName=entry["scientificName"], descriptions=descriptions,
                             characteristic=encode(traits[key][0]), references=references))
    asset = out / "vectors.json"
    asset.write_bytes(json.dumps(dict(meta=meta, rows=rows), separators=(",", ":")).encode())
    # Test-only inputs for comparisons against the saved Python rankings.
    fixtures = {q["sha256"]: encode(by_hash[q["sha256"]][1]) for q in queries}
    (out / "queries.json").write_text(json.dumps(fixtures), encoding="utf8")
    print(asset.stat().st_size, digest(asset))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--previews", action="store_true", help="Prepare 30 private thumbnails")
    prepare(parser.parse_args().previews)
