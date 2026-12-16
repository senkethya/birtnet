"""AI-A01: reuse the local validation transform and BETA-01E CPU benchmark."""
import io
import json
import sys
from time import perf_counter
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import torch
from PIL import TiffImagePlugin
import evaluate
import identify
import quantize_image as quant
import species_embeddings as text
from export_image import sha256

TEST = Path("D:/birdnet-test-data")
REF = Path("D:/birdnet-photos")
PRIORITY = ("Banded Kingfisher", "Black-backed Dwarf-Kingfisher", "Blue Pitta")
ASSETS = text.ROOT / "public/local-ai"


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def save(path, value):
    path.write_text(json.dumps(value, indent=2, allow_nan=False), encoding="utf8")


def photo(path):
    if path.suffix.lower() != ".nef":
        return identify.load_image(path)
    # Use only the camera's largest embedded JPEG. No raw development.
    with path.open("rb") as f:
        header = f.read(8)
        directory = TiffImagePlugin.ImageFileDirectory_v2(header)
        directory.load(f)
        text.require(directory.get(274) == 1, "Check NEF orientation")
        previews = []
        for offset in directory[330]:
            f.seek(offset)
            sub = TiffImagePlugin.ImageFileDirectory_v2(header)
            sub.load(f)
            if 513 in sub:
                previews.append((sub[514], sub[513]))
        size, offset = max(previews)
        f.seek(offset)
        return identify.load_image(io.BytesIO(f.read(size)))


def inputs():
    photos = evaluate.inventory(TEST, evaluate.read_mapping(evaluate.MAPPING))
    paths = [path for path, _ in photos]
    for name in PRIORITY:
        extra = sorted(p for p in (REF / name).rglob("*") if p.suffix.lower() in evaluate.EXTENSIONS)
        text.require(extra, f"No images for {name}")
        paths.extend(extra)
    return paths


def package():
    master = text.load_master(text.MASTER)
    folder = quant.OUTPUTS / ("bioclip2-" + master["datasetVersion"])
    manifest = text.validate_package(master, folder)
    region = read(text.ROOT / "data/occurrence/cambodia.json")
    text.require(region["masterSha256"] == manifest["masterSha256"],
                 "Regional catalogue mismatch")
    text.require(read(ASSETS / "embeddings.json") == manifest and
                 sha256(ASSETS / "text.f32") == manifest["sha256"] and
                 master == read(ASSETS / "birds.json"), "Staged asset mismatch")
    ids = set(region["verifiedRecorded"])
    eligible = [r for r in manifest["rows"] if r["speciesId"] in ids]
    valid = [s for s in master["species"] if s["id"] in ids and s["taxonomyStatus"] == "MATCHED"
             and s["occurrenceStatus"] == "RECORDED"]
    text.require(len(eligible) == len(valid) == len(ids) == 623 and
                 set(PRIORITY) <= {s["englishName"] for s in valid}, "Review eligibility")
    return master, manifest, eligible


@torch.inference_mode()
def run(out, paths):
    _, manifest, rows = package()
    models = {"fp32": quant.SOURCE, "int8": ASSETS / "encoder.onnx"}
    hashes = {key: sha256(path) for key, path in models.items()}
    hashes["torch"] = identify.verify_model(identify.MODEL_DIR)
    text.require(hashes["fp32"] == quant.FP32_SHA and hashes["int8"] ==
                 read(quant.OUTPUTS / "beta-01e-int8/verification.json")["graph"]["sha256"], "Model mismatch")
    out.mkdir()
    save(out / "run.json", dict(files=[(str(p), sha256(p)) for p in paths], models=hashes,
         candidates=rows, matrix=manifest["sha256"], master=manifest["masterSha256"],
         torch=torch.__version__, ort=quant.ort.__version__, numpy=np.__version__))
    torch.set_num_threads(8)
    start = perf_counter()
    model, _, transform = identify.open_clip.create_model_and_transforms(
        f"local-dir:{identify.MODEL_DIR}", device="cpu", precision="fp32", require_pretrained=True)
    model.eval()
    stats = dict(initializationSeconds=perf_counter() - start, inferenceMs=[], features=[])
    tensors = []
    for path in paths:
        with photo(path) as image:
            tensors.append(transform(image).contiguous())
    batch = torch.stack(tensors)
    del tensors
    print("Shared input", batch.shape, flush=True)
    model.encode_image(batch[:1])
    for pixels in batch:
        start = perf_counter()
        feature = identify.unit(model.encode_image(pixels[None]))
        stats["inferenceMs"].append((perf_counter() - start) * 1000)
        stats["features"].append(feature.tolist())
    save(out / "torch.json", stats)
    print("torch median ms", np.median(stats["inferenceMs"]))
    del model
    for name, path in models.items():
        stats = quant.benchmark(path, batch.numpy())
        save(out / (name + ".json"), stats)
        print(name, "median ms", stats["medianMs"])
    text.require(not attempts, "Unexpected network attempt")


if __name__ == "__main__":
    output = quant.OUTPUTS / "ai-a01"
    if sys.argv[1:] == ["--nef"]:
        run(output / "nef", sorted((REF / PRIORITY[1]).glob("*.NEF")))
    else:
        run(output, inputs())
