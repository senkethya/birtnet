"""Generate or verify the local BioCLIP 2 text package for a BirdNet JSON master."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import identify
import numpy as np
import torch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/data"))
from validate_catalogue import load_master, release_metadata, require

MASTER = ROOT / "data/master/birds.json"
DIM = 768


def digest(data):
    return hashlib.sha256(data).hexdigest()


def package_info(master):
    checksums = json.loads(Path(__file__).with_name("checksums.json").read_text())
    return {
        "formatVersion": 1,
        "datasetVersion": master["datasetVersion"],
        "schemaVersion": master["schemaVersion"],
        "taxonomyVersion": master["taxonomyVersion"],
        "masterSha256": release_metadata(master)["masterSha256"],
        "model": "imageomics/bioclip-2",
        "revision": identify.REVISION,
        "files": checksums,
        "openClip": identify.open_clip.__version__,
        "torch": torch.__version__,
        "prompt": {
            "field": "scientificName",
            "templates": identify.prompts("{scientificName}"),
            "reference": "Imageomics/bioclip-2@49e1cf50e0341ed41d13353d23cbf963bdb1293a",
            "pooling": "L2 normalize each prompt, mean, L2 normalize",
            "tokenizer": "OpenCLIP local-dir, context 77",
        },
        "dimensions": DIM,
        "count": len(master["species"]),
        "vectorFile": "text.f32",
        "dtype": "float32-le",
        "layout": "row-major",
    }


def candidates(master):
    return [{"id": s["id"], "name": s["scientificName"]}
            for s in sorted(master["species"], key=lambda s: s["id"])]


def mapping(master, vectors):
    return [{"row": i, "speciesId": c["id"], "scientificName": c["name"],
             "sha256": digest(vectors[i].tobytes())}
            for i, c in enumerate(candidates(master))]


def validate_package(master, folder):
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf8"))
    for key, value in package_info(master).items():
        require(manifest.get(key) == value, f"Incompatible {key}")
    data = (folder / "text.f32").read_bytes()
    require(len(data) == manifest["bytes"] == len(master["species"]) * DIM * 4, "Wrong vector size")
    require(digest(data) == manifest["sha256"], "Vector checksum mismatch")
    vectors = np.frombuffer(data, dtype="<f4").reshape(-1, DIM)
    require(np.isfinite(vectors).all(), "Non-finite vector")
    require(np.allclose(np.linalg.norm(vectors, axis=1), 1, atol=1e-5), "Non-unit vector")
    require(mapping(master, vectors) == manifest["rows"], "Incorrect UUID, prompt or row mapping")
    require(np.isfinite(manifest["logitScale"]) and manifest["logitScale"] > 0, "Bad scale")
    return manifest


@torch.inference_mode()
def generate(master, folder):
    if folder.exists():
        raise FileExistsError("Choose a new output directory to preserve the existing package.")
    session = identify.load_session(candidates(master))
    vectors = session.prototypes.cpu().numpy().astype("<f4", copy=False)
    data = vectors.tobytes()
    manifest = package_info(master)
    manifest.update(logitScale=session.scale, rows=mapping(master, vectors),
                    bytes=len(data), sha256=digest(data))
    require(not attempts, "Attempted network access")
    folder.mkdir(parents=True)
    (folder / "text.f32").write_bytes(data)
    (folder / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf8")
    print(torch.cuda.get_device_name(), "text generation seconds", session.text_ready - session.initialized)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("generate", "validate"))
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    master = load_master(MASTER)
    if args.action == "generate":
        generate(master, args.folder)
    result = validate_package(master, args.folder)
    require(not attempts, "Attempted network access")
    print("Validated", result["count"], "vectors", result["sha256"])


if __name__ == "__main__":
    main()
