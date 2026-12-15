"""Export the pinned BioCLIP 2 visual tower and verify native FP32 parity."""
import argparse
import gc
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
from time import perf_counter

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import onnx
import onnxruntime as ort
import onnxscript
import torch
from torch import nn

import identify
from species_embeddings import DIM, load_master, require, validate_package

HERE = Path(__file__).resolve().parent
OPSET = 18
INPUT = (1, 3, 224, 224)
OUTPUT = (1, DIM)
LIMITS = {"unitError": 1e-5, "maxAbs": 1e-4, "cosineMin": 0.99999, "scoreMaxAbs": 1e-4}


class ImageEncoder(nn.Module):
    def __init__(self, visual):
        super().__init__()
        self.visual = visual

    def forward(self, pixels):
        return nn.functional.normalize(self.visual(pixels), dim=-1)


def sha256(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def inspect_graph(path, *, allow_int8=False):
    onnx.checker.check_model(str(path), full_check=True)
    graph_model = onnx.load(path, load_external_data=False)
    graph = graph_model.graph
    imports = {item.domain: item.version for item in graph_model.opset_import}
    require(imports.get("") == OPSET, f"Unexpected opsets {imports}")
    for ports, name, shape in ((graph.input, "pixels", INPUT), (graph.output, "embedding", OUTPUT)):
        require(len(ports) == 1 and ports[0].name == name, f"Unexpected {name} interface")
        tensor = ports[0].type.tensor_type
        require(tensor.elem_type == onnx.TensorProto.FLOAT, f"{name} must be FP32")
        require(tuple(d.dim_value for d in tensor.shape.dim) == shape, f"Invalid {name} shape")
    for weight in graph.initializer:
        require(not weight.external_data, "External data is not allowed")
        require((allow_int8 and weight.data_type == onnx.TensorProto.INT8) or
                weight.data_type in (onnx.TensorProto.FLOAT, onnx.TensorProto.INT64,
                                       onnx.TensorProto.INT32, onnx.TensorProto.BOOL),
                f"Unexpected initializer type for {weight.name}")
    require(all(node.domain in ("", "ai.onnx") for node in graph.node), "Custom operators")
    return {"opsets": imports, "irVersion": graph_model.ir_version,
            "operators": dict(Counter(n.op_type for n in graph.node)),
            "initializers": len(graph.initializer), "bytes": path.stat().st_size,
            "sha256": sha256(path), "pixels": INPUT, "embedding": OUTPUT}


def export_model(model, path):
    encoder = ImageEncoder(model.visual).eval()
    count = sum(p.numel() for p in encoder.parameters())
    require(count == 303966208, f"Unexpected visual parameter count: {count}")
    started = perf_counter()
    torch.onnx.export(encoder, (torch.zeros(INPUT, dtype=torch.float32),), str(path),
                      input_names=["pixels"], output_names=["embedding"],
                      dynamo=True, verbose=False, opset_version=OPSET, external_data=False)
    elapsed = perf_counter() - started
    gc.collect()
    return {"visualParameters": count, "exportSeconds": elapsed}


def compare(reference, actual, matrix):
    for feature in (reference, actual):
        require(feature.shape == OUTPUT and feature.dtype == np.float32, "Invalid embedding interface")
        require(np.isfinite(feature).all(), "Non-finite embedding")
    a, b = reference[0].astype(np.float64), actual[0].astype(np.float64)
    norms = np.linalg.norm(a), np.linalg.norm(b)
    require(max(abs(n - 1) for n in norms) <= LIMITS["unitError"], "Embedding is not normalized")
    before = matrix @ reference[0]
    after = matrix @ actual[0]
    order_a = np.argsort(-before, kind="stable")
    order_b = np.argsort(-after, kind="stable")
    max_abs = float(np.max(np.abs(a - b)))
    cosine = float((a @ b) / (norms[0] * norms[1]))
    score_error = float(np.max(np.abs(before - after)))
    same_five = bool(np.array_equal(order_a[:5], order_b[:5]))
    passed = (max_abs <= LIMITS["maxAbs"] and cosine >= LIMITS["cosineMin"]
              and score_error <= LIMITS["scoreMaxAbs"] and same_five)
    return {"maxAbs": max_abs, "cosine": cosine, "scoreMaxAbs": score_error,
            "norms": [float(n) for n in norms], "sameTopFive": same_five,
            "changedPositions": int(np.count_nonzero(order_a != order_b)),
            "torchTopFive": order_a[:5].tolist(), "onnxTopFive": order_b[:5].tolist(),
            "passed": passed}


def verify_photos(model, preprocess, path, photos, matrix, rows):
    session = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
    results = []
    with torch.inference_mode():
        for index, photo in enumerate(photos, 1):
            with identify.load_image(photo) as image:
                pixels = preprocess(image).unsqueeze(0).contiguous()
            reference = identify.unit(model.encode_image(pixels)).numpy()
            actual, = session.run(["embedding"], {"pixels": pixels.numpy()})
            result = compare(reference, actual, matrix)
            for field in ("torchTopFive", "onnxTopFive"):
                result[field] = [rows[i]["speciesId"] for i in result[field]]
            result["sample"] = index
            results.append(result)
    return results


def run(folder, embeddings, photos):
    require(len(set(p.resolve() for p in photos)) == len(photos), "Duplicate photos")
    require(all(p.is_file() for p in photos), "Missing input photograph")
    require(not folder.exists(), "Choose a new output directory")
    package = validate_package(load_master(), embeddings)
    require(package["count"] == 707, "Expected BETA-01C candidate set")
    matrix = np.fromfile(embeddings / package["vectorFile"], dtype="<f4").reshape(-1, DIM)
    checkpoint = identify.verify_model(identify.MODEL_DIR)
    model, _, preprocess = identify.open_clip.create_model_and_transforms(
        f"local-dir:{identify.MODEL_DIR}", device="cpu", precision="fp32", require_pretrained=True
    )
    model.eval()
    torch.set_num_threads(8)
    folder.mkdir(parents=True)
    path = folder / "bioclip2-image.onnx"
    info = export_model(model, path)
    info.update(inspect_graph(path))
    print(info, flush=True)
    samples = verify_photos(model, preprocess, path, photos, matrix, package["rows"])
    report = {"checkpointSha256": checkpoint, "revision": identify.REVISION,
              "datasetVersion": package["datasetVersion"], "masterSha256": package["masterSha256"],
              "textSha256": package["sha256"], "graph": info,
              "torch": torch.__version__, "openClip": identify.open_clip.__version__,
              "onnx": onnx.__version__, "onnxscript": onnxscript.__version__,
              "onnxruntime": ort.__version__, "provider": "CPUExecutionProvider",
              "limits": LIMITS, "samples": samples, "networkAttempts": len(attempts)}
    (folder / "verification.json").write_text(json.dumps(report, indent=2, allow_nan=False),
                                               encoding="utf8")
    require(not attempts, "Unexpected network attempt")
    require(all(item["passed"] for item in samples), "Parity failed. Inspect verification.json")
    print(f"Verified {len(samples)} photographs against {len(matrix)} species.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run_name", help="New directory under tools/ai/outputs")
    parser.add_argument("photos", type=Path, nargs=5)
    parser.add_argument("--embeddings", type=Path, default=HERE / "outputs/bioclip2-0.1.0")
    args = parser.parse_args()
    if not args.run_name.replace("-", "").isalnum():
        parser.error("Run name must use letters, numbers or hyphens")
    run(HERE / "outputs" / args.run_name, args.embeddings, args.photos)


if __name__ == "__main__":
    main()
