"""Send five local OpenCLIP tensors and native INT8 rankings to the browser test over stdout."""
import base64
import json
import sys
from pathlib import Path

from verify_offline import block_network

sys.addaudithook(block_network)

import numpy as np

from quantize_image import OUTPUTS, measure, prepare


def main():
    batch = prepare([Path(arg) for arg in sys.argv[1:]])
    directory = OUTPUTS / "beta-01e-int8"
    features, _ = measure(directory / "bioclip2-image-int8.onnx", batch)
    previous = json.loads((directory / "verification.json").read_text())
    package = OUTPUTS / "bioclip2-0.1.0"
    matrix = np.fromfile(package / "text.f32", "<f4").reshape(707, 768)
    rows = json.loads((package / "manifest.json").read_text())["rows"]
    results = []
    for pixels, feature, sample in zip(batch, features, previous["samples"], strict=True):
        scores = matrix @ feature[0]
        top = np.argsort(-scores, kind="stable")[:5]
        if [rows[i]["speciesId"] for i in top] != sample["int8TopFive"]:
            raise ValueError("Photo order or native reference differs from BETA-01E")
        results.append({
            "tensor": base64.b64encode(pixels.tobytes()).decode("ascii"),
            "names": [rows[i]["scientificName"] for i in top],
            "scores": scores[top].tolist(),
        })
    print(json.dumps(results, allow_nan=False))


if __name__ == "__main__":
    main()
