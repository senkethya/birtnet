"""BETA-01B.2: local BioCLIP 2 zero-shot ranking for one photograph."""
import argparse
import hashlib
import json
import math
import os
from dataclasses import dataclass
from pathlib import Path
from time import perf_counter
from uuid import UUID

os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"

import open_clip
import psutil
import torch
from open_clip.zero_shot_metadata import OPENAI_IMAGENET_TEMPLATES
from PIL import Image, ImageOps

REVISION = "2957b322090f9cb17ae72c71981c7218a28d81e0"
MODEL_DIR = Path(__file__).resolve().parent / "models" / REVISION
MIB = 1024 ** 2


def verify_model(directory):
    manifest = Path(__file__).with_name("checksums.json")
    hashes = json.loads(manifest.read_text(encoding="utf8"))
    for filename, expected in hashes.items():
        path = directory / filename
        if not path.is_file():
            raise ValueError(f"Missing {filename}. Run download.ps1 first.")
        with path.open("rb") as stream:
            actual = hashlib.file_digest(stream, "sha256").hexdigest()
        if actual != expected:
            raise ValueError(f"SHA-256 mismatch for {filename}. Check download.ps1.")
    return hashes["open_clip_model.safetensors"]


def read_candidates(path):
    rows = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or not rows:
        raise ValueError("Expected a non-empty JSON array of candidates.")
    ids, names = set(), set()
    candidates = []
    for index, row in enumerate(rows, 1):
        if not isinstance(row, dict) or not isinstance(row.get("id"), str):
            raise ValueError(f"Expected a UUID string at candidate {index}.")
        species_id = str(UUID(row["id"]))
        name = row.get("name")
        if not isinstance(name, str) or not name.strip() or not name.isprintable():
            raise ValueError(f"Invalid name at candidate {index}.")
        name = name.strip()
        if species_id in ids or name.casefold() in names:
            raise ValueError(f"Duplicate ID or name at candidate {index}.")
        ids.add(species_id)
        names.add(name.casefold())
        candidates.append({"id": species_id, "name": name})
    return candidates


def load_image(path):
    with Image.open(path) as image:
        return ImageOps.exif_transpose(image).convert("RGB")


def prompts(name):
    # Imageomics prepends one template to OpenCLIP's 80 ImageNet prompts.
    return [f"a photo of {name}.", *(template(name) for template in OPENAI_IMAGENET_TEMPLATES)]


def unit(features):
    lengths = features.norm(dim=-1, keepdim=True)
    if not torch.isfinite(lengths).all() or (lengths <= 0).any():
        raise ValueError("Invalid model embedding.")
    return features / lengths


def encode_candidates(model, tokenizer, candidates):
    vectors = []
    for candidate in candidates:
        tokens = tokenizer(prompts(candidate["name"]))
        # Bound temporary GPU allocations independently of candidate count.
        batches = [model.encode_text(batch.cuda()) for batch in tokens.split(16)]
        prompt_features = unit(torch.cat(batches))
        vectors.append(unit(prompt_features.mean(dim=0)))
    return torch.stack(vectors)


def rank(candidates, scores, scale):
    if not math.isfinite(scale) or scale <= 0:
        raise ValueError("Invalid logit scale.")
    results = []
    for candidate, score in zip(candidates, scores, strict=True):
        if not math.isfinite(score):
            raise ValueError("Non-finite similarity.")
        results.append({**candidate, "cosine": score, "logit": scale * score})
    return sorted(results, key=lambda result: result["cosine"], reverse=True)


def cuda_time():
    torch.cuda.synchronize()
    return perf_counter()


@dataclass
class Session:
    model: torch.nn.Module
    preprocess: object
    prototypes: torch.Tensor
    scale: float
    checkpoint_hash: str
    verified: float
    initialized: float
    text_ready: float


def load_session(candidates):
    checkpoint_hash = verify_model(MODEL_DIR)
    verified = perf_counter()
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA unavailable. Check the NVIDIA driver and PyTorch CUDA build.")
    torch.cuda.reset_peak_memory_stats()
    source = f"local-dir:{MODEL_DIR}"
    model, _, preprocess = open_clip.create_model_and_transforms(
        source, device="cuda", precision="fp32", require_pretrained=True
    )
    model.eval()
    tokenizer = open_clip.get_tokenizer(source)
    scale = model.logit_scale.exp().item()
    initialized = cuda_time()
    prototypes = encode_candidates(model, tokenizer, candidates)
    if prototypes.shape != (len(candidates), 768):
        raise ValueError("Unexpected BioCLIP 2 prototype shape.")
    text_ready = cuda_time()
    return Session(model, preprocess, prototypes, scale, checkpoint_hash, verified, initialized, text_ready)


def prepare_image(image, preprocess):
    pixels = preprocess(image).unsqueeze(0).cuda()
    if pixels.shape != (1, 3, 224, 224):
        raise ValueError("Unexpected BioCLIP 2 input shape.")
    return pixels


def score_image(session, pixels):
    before = cuda_time()
    feature = unit(session.model.encode_image(pixels))
    scores = (session.prototypes @ feature.squeeze(0)).tolist()
    return scores, round((cuda_time() - before) * 1000, 3)


@torch.inference_mode()
def identify(photo, candidate_path, repeats):
    started = perf_counter()
    candidates = read_candidates(candidate_path)
    image = load_image(photo)
    decoded = perf_counter()
    session = load_session(candidates)
    with image:
        pixels = prepare_image(image, session.preprocess)
    prepared = cuda_time()
    durations = []
    for _ in range(repeats):
        scores, elapsed = score_image(session, pixels)
        durations.append(elapsed)

    results = rank(candidates, scores, session.scale)
    memory = psutil.Process().memory_info()
    return {
        "model": "imageomics/bioclip-2",
        "revision": REVISION,
        "checkpoint_sha256": session.checkpoint_hash,
        "device": torch.cuda.get_device_name(),
        "logit_scale_exp": session.scale,
        "results": results,
        "timing_ms": {
            "read_inputs": round((decoded - started) * 1000, 3),
            "verify_files": round((session.verified - decoded) * 1000, 3),
            "initialize": round((session.initialized - session.verified) * 1000, 3),
            "encode_candidates": round((session.text_ready - session.initialized) * 1000, 3),
            "preprocess": round((prepared - session.text_ready) * 1000, 3),
            "image_and_similarity": durations,
        },
        "memory_mib": {
            "process_rss": round(memory.rss / MIB, 1),
            "peak_working_set": round(memory.peak_wset / MIB, 1),
            "cuda_peak_allocated": round(torch.cuda.max_memory_allocated() / MIB, 1),
            "cuda_peak_reserved": round(torch.cuda.max_memory_reserved() / MIB, 1),
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("photo", type=Path)
    parser.add_argument("candidates", type=Path, help="JSON array of {id, name} objects")
    parser.add_argument("--repeat", type=int, default=1, help="Time repeated image passes")
    args = parser.parse_args()
    if args.repeat < 1:
        parser.error("--repeat must be positive")
    try:
        report = identify(args.photo, args.candidates, args.repeat)
        print(json.dumps(report, indent=2, allow_nan=False))
    except (OSError, ValueError, RuntimeError, Image.DecompressionBombError) as exc:
        parser.exit(1, f"Identification failed: {exc}\n")


if __name__ == "__main__":
    main()
