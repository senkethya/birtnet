"""Evaluate an owner-labelled folder tree locally against the experimental list."""
import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path
from uuid import UUID

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import identify as ai
from PIL import Image

HERE = Path(__file__).resolve().parent
MAPPING = HERE / "evaluation_species.csv"
EXTENSIONS = {".jpg", ".jpeg", ".png", ".avif", ".webp", ".tif", ".tiff"}


def read_mapping(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        rows = list(csv.DictReader(stream))
    folders = {}
    for row in rows:
        folder = row["folder"]
        if not folder or folder in folders:
            raise ValueError("Missing or repeated folder")
        if any(row[key] for key in ("id", "english", "name")):
            if not row["name"].strip() or not row["english"].strip():
                raise ValueError(f"Incomplete mapping for {folder}")
            row["id"] = str(UUID(row["id"]))
        folders[folder] = row
    for key in ("id", "english", "name"):
        values = [r[key].casefold() for r in rows if r[key]]
        if len(set(values)) != len(values):
            raise ValueError(f"Duplicate {key}")
    return folders


def inventory(root, folders):
    actual = {p.name for p in root.iterdir() if p.is_dir()}
    if actual != set(folders):
        raise ValueError(f"Review unmatched folders: {actual ^ set(folders)}")
    photos = []
    for path in sorted(root.rglob("*")):
        if path.is_file() and path.suffix.lower() in EXTENSIONS:
            relative = path.relative_to(root)
            if len(relative.parts) < 2:
                raise ValueError("Image outside labelled folder")
            photos.append((path, folders[relative.parts[0]]))
    return photos


def dataset_hash(photos, root):
    digest = hashlib.sha256()
    for path, _ in photos:
        digest.update(path.relative_to(root).as_posix().encode())
        with path.open("rb") as stream:
            digest.update(hashlib.file_digest(stream, "sha256").digest())
    return digest.hexdigest()


def record(relative, expected, ranked, duration):
    species_id = expected["id"]
    position = None
    if species_id:
        position = [item["id"] for item in ranked].index(species_id) + 1
    return {
        "photo": relative,
        "expected_id": species_id,
        "expected_english": expected["english"],
        "expected_scientific": expected["name"],
        "correct_rank": position,
        "top1": position == 1 if position else None,
        "top5": position <= 5 if position else None,
        "margin": ranked[0]["cosine"] - ranked[1]["cosine"],
        "inference_ms": duration,
        "top_five": ranked[:5],
    }


def metrics(records):
    scored = [r for r in records if r["correct_rank"] is not None]
    result = {"images": len(records), "scored": len(scored)}
    for key in ("top1", "top5"):
        hits = sum(r[key] for r in scored)
        result[key + "_correct"] = hits
        result[key + "_accuracy"] = hits / len(scored) if scored else None
    return result


def flatten(row):
    flat = {key: value for key, value in row.items() if key != "top_five"}
    for index, prediction in enumerate(row["top_five"], 1):
        for key in ("id", "english", "name", "cosine"):
            flat[f"rank{index}_{key}"] = prediction[key]
    return flat


def write_csv(path, rows, columns):
    with path.open("w", newline="", encoding="utf-8-sig") as stream:
        writer = csv.DictWriter(stream, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def save_results(output, metadata, folders, records, failures):
    summaries = []
    for folder, species in folders.items():
        subset = [r for r in records if Path(r["photo"]).parts[0] == folder]
        summaries.append({**species, **metrics(subset)})
    report = dict(metadata, overall=metrics(records), per_species=summaries,
                  failures=failures, records=records)
    (output / "results.json").write_text(json.dumps(report, indent=2, allow_nan=False),
                                          encoding="utf8")
    rows = [flatten(r) for r in records]
    write_csv(output / "results.csv", rows, rows[0].keys())
    errors = [r for r in rows if r["top1"] is False]
    write_csv(output / "incorrect.csv", errors, rows[0].keys())
    write_csv(output / "per_species.csv", summaries, summaries[0].keys())
    print(report["overall"], "Failures:", len(failures))


@ai.torch.inference_mode()
def evaluate(root, output):
    folders = read_mapping(MAPPING)
    candidates = [row for row in folders.values() if row["id"]]
    photos = inventory(root, folders)
    if len(candidates) < 5 or not photos:
        raise ValueError("Need five or more candidates and at least one image")
    fingerprint = dataset_hash(photos, root)
    output.mkdir(parents=True, exist_ok=False)
    (output / "candidates.json").write_text(json.dumps(candidates, indent=2), encoding="utf8")
    session = ai.load_session(candidates)
    records, failures = [], []
    for path, expected in photos:
        relative = path.relative_to(root).as_posix()
        try:
            with ai.load_image(path) as image:
                pixels = ai.prepare_image(image, session.preprocess)
        except (OSError, ValueError, Image.DecompressionBombError) as exc:
            failures.append({"photo": relative, "error": type(exc).__name__})
            continue
        scores, duration = ai.score_image(session, pixels)
        ranked = ai.rank(candidates, scores, session.scale)
        records.append(record(relative, expected, ranked, duration))
    if not records:
        raise ValueError("No decodable photographs")
    if dataset_hash(inventory(root, folders), root) != fingerprint:
        raise RuntimeError("Images changed during evaluation. Rerun in a new output directory.")
    if attempts:
        raise RuntimeError(f"Blocked network attempts: {attempts}")
    metadata = {
        "model": "imageomics/bioclip-2",
        "revision": ai.REVISION,
        "sha256": session.checkpoint_hash,
        "mapping_sha256": hashlib.sha256(MAPPING.read_bytes()).hexdigest(),
        "device": ai.torch.cuda.get_device_name(),
        "candidate_count": len(candidates),
        "dataset_sha256": fingerprint,
        "input_count": len(photos),
        "initialization_ms": (session.initialized - session.verified) * 1000,
        "text_ms": (session.text_ready - session.initialized) * 1000,
        "network_attempts": len(attempts),
    }
    save_results(output, metadata, folders, records, failures)
    print(metadata)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("run", help="New directory name within tools/ai/outputs")
    args = parser.parse_args()
    if not args.run.replace("-", "").isalnum():
        parser.error("Use only letters, numbers and hyphens for the run name")
    evaluate(args.root.resolve(), HERE / "outputs" / args.run)
