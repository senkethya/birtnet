"""Quantize BETA-01D visual weights and compare five photos in isolated CPU sessions."""
import argparse
import json
import subprocess
import sys
from pathlib import Path
from time import perf_counter

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import onnx
import onnxruntime as ort
import psutil
from onnx import TensorProto, helper, numpy_helper

HERE = Path(__file__).resolve().parent
OUTPUTS = HERE / "outputs"
SOURCE = OUTPUTS / "beta-01d-fp32/bioclip2-image.onnx"
FP32_SHA = "8e8c781e6be700f945443682ad0499054e4b151653c58bdc3af5650b6020f7a0"
TEXT_SHA = "3da23b73269d0e5ab2b408246acb2746a3c76c4b3baed974e92d2ee088474a66"


def quantize_matrix(values, axis):
    """Symmetric signed INT8 with one FP32 scale per output channel."""
    if values.ndim != 2 or axis not in (0, 1) or not np.isfinite(values).all():
        raise ValueError("Expected a finite projection matrix")
    scales = np.max(np.abs(values), axis=1 - axis) / np.float32(127)
    scales[scales == 0] = 1
    rounded = np.rint(values / np.expand_dims(scales, 1 - axis))
    return np.clip(rounded, -127, 127).astype(np.int8), scales


def convert(source, target):
    model = onnx.load(source)
    graph = model.graph
    right = {node.input[1] for node in graph.node if node.op_type == "MatMul"}
    # Fused QKV weights are split before transposition, so outputs are rows.
    fused = {node.input[0] for node in graph.node if node.op_type == "Split"
             and node.input[0].endswith(".attn.in_proj_weight")}
    counts = [0, 0]
    for weight in list(graph.initializer):
        name = weight.name
        if name not in right and name not in fused:
            continue
        axis = 0 if name in fused else 1
        values, scales = quantize_matrix(numpy_helper.to_array(weight), axis)
        weight.CopyFrom(numpy_helper.from_array(values, name + ".int8"))
        scale = numpy_helper.from_array(scales, name + ".scale")
        zero = numpy_helper.from_array(np.zeros_like(scales, dtype=np.int8), name + ".zero")
        graph.initializer.extend([scale, zero])
        graph.node.insert(0, helper.make_node(
            "DequantizeLinear", [weight.name, scale.name, zero.name], [name], axis=axis))
        counts[axis] += 1
    if counts != [24, 73]:
        raise ValueError(f"Unexpected fused and direct matrix counts {counts}")
    onnx.save(model, target)


def benchmark(path, batch):
    """Run in a fresh process so peak working set excludes export and photo decoding."""
    process = psutil.Process()
    baseline = process.memory_info().rss
    options = ort.SessionOptions()
    options.intra_op_num_threads = 8
    start = perf_counter()
    session = ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
    initialization = perf_counter() - start
    session.run(["embedding"], {"pixels": batch[:1]})
    times = []
    features = []
    for pixels in batch:
        feeds = {"pixels": pixels[None]}
        start = perf_counter()
        feature, = session.run(["embedding"], feeds)
        times.append((perf_counter() - start) * 1000)
        if feature.dtype != np.float32 or feature.shape != (1, 768):
            raise ValueError("Unexpected runtime output")
        features.append(feature.tolist())
    memory = process.memory_info()
    return {"features": features, "initializationSeconds": initialization,
            "inferenceMs": times, "medianMs": float(np.median(times)),
            "baselineBytes": baseline, "finalBytes": memory.rss,
            "peakBytes": getattr(memory, "peak_wset", None)}


def measure(path, batch):
    result = subprocess.run([sys.executable, "-B", __file__, "--worker", str(path)],
                            input=batch.tobytes(), stdout=subprocess.PIPE, check=True)
    stats = json.loads(result.stdout)
    return np.asarray(stats.pop("features"), dtype=np.float32), stats


def prepare(photos):
    import identify
    from export_image import sha256
    from open_clip.transform import PreprocessCfg, image_transform_v2

    if len({path.resolve() for path in photos}) != 5:
        raise ValueError("Supply five distinct BETA-01D photos in reference order")
    config = identify.MODEL_DIR / "open_clip_config.json"
    hashes = json.loads((HERE / "checksums.json").read_text())
    if sha256(config) != hashes[config.name]:
        raise ValueError("OpenCLIP config mismatch")
    cfg = PreprocessCfg(size=224, **json.loads(config.read_text())["preprocess_cfg"])
    transform = image_transform_v2(cfg, is_train=False)
    batch = []
    for path in photos:
        with identify.load_image(path) as image:
            batch.append(transform(image).numpy())
    return np.stack(batch)


def comparison(before, after, matrix, rows):
    from export_image import compare

    result = compare(before, after, matrix)
    # BETA-01D's strict FP32 parity threshold does not apply to lossy compression.
    del result["passed"]
    first = [rows[i]["speciesId"] for i in result.pop("torchTopFive")]
    second = [rows[i]["speciesId"] for i in result.pop("onnxTopFive")]
    result.update(fp32TopFive=first, int8TopFive=second, sameTopOne=first[0] == second[0],
                  sharedTopFive=len(set(first) & set(second)))
    return result


def run(folder, photos):
    from export_image import inspect_graph, sha256
    from species_embeddings import load_master, require, validate_package

    require(not folder.exists(), "Choose an unused output name")
    reference = json.loads(SOURCE.with_name("verification.json").read_text())
    require(sha256(SOURCE) == reference["graph"]["sha256"] == FP32_SHA, "Wrong FP32 model")
    embeddings = OUTPUTS / "bioclip2-0.1.0"
    package = validate_package(load_master(), embeddings)
    require(package["count"] == 707 and package["sha256"] == reference["textSha256"] == TEXT_SHA,
            "Incorrect text package")
    matrix = np.fromfile(embeddings / package["vectorFile"], "<f4").reshape(707, 768)
    batch = prepare(photos)
    before, fp32 = measure(SOURCE, batch)
    rows = package["rows"]
    for feature, sample in zip(before, reference["samples"], strict=True):
        order = np.argsort(-(matrix @ feature[0]), kind="stable")
        require([rows[i]["speciesId"] for i in order[:5]] == sample["onnxTopFive"],
                "FP32 ranking differs from BETA-01D. Check photo selection and order.")

    folder.mkdir(parents=True)
    target = folder / "bioclip2-image-int8.onnx"
    start = perf_counter()
    convert(SOURCE, target)
    seconds = perf_counter() - start
    info = inspect_graph(target, allow_int8=True)
    expected = dict(reference["graph"]["operators"], DequantizeLinear=97)
    require(info["operators"] == expected, "Unexpected operator inventory")
    require(sha256(SOURCE) == FP32_SHA, "FP32 file changed")
    after, int8 = measure(target, batch)
    samples = [comparison(a, b, matrix, rows) for a, b in zip(before, after, strict=True)]
    require(not attempts, "Unexpected network attempt")
    report = {"method": "symmetric per-output-channel INT8 weights, FP32 compute",
              "sourceSha256": FP32_SHA, "sourceBytes": SOURCE.stat().st_size,
              "reductionPercent": 100 * (1 - info["bytes"] / SOURCE.stat().st_size),
              "conversionSeconds": seconds, "graph": info, "textSha256": TEXT_SHA,
              "datasetVersion": package["datasetVersion"], "revision": package["revision"],
              "onnx": onnx.__version__, "onnxruntime": ort.__version__,
              "provider": "CPUExecutionProvider", "intraOpThreads": 8,
              "fp32": fp32, "int8": int8, "samples": samples}
    (folder / "verification.json").write_text(json.dumps(report, indent=2, allow_nan=False),
                                               encoding="utf8")
    print(target, info["sha256"], flush=True)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--worker":
        batch = np.frombuffer(sys.stdin.buffer.read(), np.float32).reshape(5, 3, 224, 224)
        stats = benchmark(sys.argv[2], batch)
        if attempts:
            raise RuntimeError("Unexpected network attempt")
        print(json.dumps(stats, allow_nan=False))
        return
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run_name")
    parser.add_argument("photos", type=Path, nargs=5)
    args = parser.parse_args()
    if not args.run_name.replace("-", "").isalnum():
        parser.error("Use letters, digits and hyphens for the new output directory")
    run(OUTPUTS / args.run_name, args.photos)


if __name__ == "__main__":
    main()
