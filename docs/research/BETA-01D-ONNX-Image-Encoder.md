# BETA-01D — BioCLIP 2 FP32 visual encoder

15 December 2026 · Local development reference · [Investigation](BETA-01A-BioCLIP2-Investigation.md) · [Native baseline](BETA-01B.2-Local-Inference.md) · [Text package](BETA-01C-Cambodian-Dataset.md)

**Passed.** Native ONNX Runtime and PyTorch produced the same ordered top five and the same full 707-species order for five photos. This is a conversion check. It measures agreement between implementations and says nothing about whether the first species is correct.

## Artifact

| Property | Measured value |
| --- | --- |
| File | `tools/ai/outputs/beta-01d-fp32/bioclip2-image.onnx` |
| Size | 1,217,802,934 bytes (1.134 GiB), embedded weights |
| SHA-256 | `8e8c781e6be700f945443682ad0499054e4b151653c58bdc3af5650b6020f7a0` |
| Export duration | 11.592 s for torch.onnx.export including serialization, excluding loading, checks and inference |
| Graph | ONNX IR 10, standard opset 18, 1,021 nodes, 309 initializers |
| Visual parameters | 303,966,208 |
| Input | `pixels`, float32 [1, 3, 224, 224], NCHW, RGB |
| Output | `embedding`, float32 [1, 768], L2-normalized after projection |
| Source | [Imageomics BioCLIP 2](https://huggingface.co/imageomics/bioclip-2/tree/2957b322090f9cb17ae72c71981c7218a28d81e0), revision `2957b322090f9cb17ae72c71981c7218a28d81e0` |
| Checkpoint SHA-256 | `b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef` |
| Text package | Catalogue 0.1.0, 707 × 768, SHA-256 `3da23b73269d0e5ab2b408246acb2746a3c76c4b3baed974e92d2ee088474a66` |

The [exporter](../../tools/ai/export_image.py) checks the local config and SafeTensors hashes, validates the BETA-01C manifest and row checksums, loads the pinned OpenCLIP model in FP32 evaluation mode and wraps only its visual module and normalization. The text encoder, species vectors, scoring and preprocessing stay outside the graph.

Use the same OpenCLIP validation transform as the reference. Apply EXIF orientation once, convert to RGB, resize the shorter side to 224 with bicubic filtering, center-crop 224 square, scale bytes to [0, 1], subtract [0.48145466, 0.4578275, 0.40821073] and divide by [0.26862954, 0.26130258, 0.27577711] in RGB order. Do not pass raw pixels or apply normalization twice.

## Numerical verification

On Windows x64, both PyTorch 2.14.1+cu130 and ONNX Runtime 1.32.0 ran on CPU. Input tensors were shared after preprocessing. PyTorch used the original model's encode_image path followed by normalization. ONNX output was checked directly without renormalizing it. Each output was multiplied by the same complete float32 text matrix. Stable descending sort retained manifest row order on exact ties. Results map to permanent species UUIDs.

Acceptance limits were set before comparison. Each vector must be finite with absolute norm error at most 1e-5. Maximum absolute differences in embedding components and across raw species cosine scores must each be at most 1e-4. Cosine between the two embeddings must reach 0.99999. Ordered top-five UUIDs must match exactly. These engineering limits allow small FP32 operation-order differences while catching ranking changes close to the display boundary. Full-order differences are also counted. Raw scores are not confidence percentages.

| Owner folder label | Max component error | Embedding cosine | Max score error | Changed ranks / 707 |
| --- | ---: | ---: | ---: | ---: |
| Common Kingfisher | 6.1002e-7 | 0.9999999999905 | 7.1526e-7 | 0 |
| Red-headed Vulture | 3.0047e-7 | 0.9999999999967 | 4.7684e-7 | 0 |
| Malaysian Plover | 3.2037e-7 | 0.9999999999976 | 6.5565e-7 | 0 |
| Black-headed Parrotbill | 6.1095e-7 | 0.9999999999908 | 7.7486e-7 | 0 |
| Collared Owlet | 2.6822e-7 | 0.9999999999970 | 5.9605e-7 | 0 |

The five inputs cover a kingfisher, large raptor, shorebird, small passerine and owl. They were selected before export for variety. No accuracy experiment was performed. The worst unit-length error was below 3e-7. The local `verification.json` records sample order, both top-five UUID lists, scores' maximum absolute differences, norms, operator counts, versions and hashes without photo paths or EXIF data. The empty opset domain denotes standard ONNX. In PowerShell use `ConvertFrom-Json -AsHashtable` to read that key.

## Reproduce

Use the [existing environment](../../tools/ai/README.md), pinned checkpoint and local [BETA-01C text package](BETA-01C-Cambodian-Dataset.md). The Windows lock adds ONNX 1.23.2, ONNX Script 0.7.2 and ONNX Runtime CPU 1.32.0 plus their required dependencies. No existing packages changed version.

From the repository root in PowerShell 7, sync once. The native run itself needs no network.

```powershell
Set-Location tools/ai
$env:UV_CACHE_DIR = "$PWD/.cache/uv"
$py = '.\.venv\Scripts\python.exe'
uv pip sync requirements-win-cu130.lock --python $py --torch-backend cu130 --require-hashes
uv pip check --python $py
& $py -B -m unittest discover -v
```

Supply five distinct local photos. For the same owner dataset, this selects the first JPEG in each of the five original folders in sample order. The run name must be new. Existing output is never overwritten.

```powershell
$root = 'D:\birdnet-test-data'
$folders = 'common kingfisher','Red-headed Vulture','malaysian plover','Black-headed Parrotbill','collared owlet'
$photos = foreach ($folder in $folders) {
    Get-ChildItem -LiteralPath (Join-Path $root $folder) -File -Filter '*.jpg' |
        Sort-Object Name | Select-Object -First 1 -ExpandProperty FullName
}
& $py -B export_image.py fp32-rebuild @photos
if ($LASTEXITCODE -ne 0) { throw 'Export or verification failed' }
Get-FileHash outputs/fp32-rebuild/bioclip2-image.onnx -Algorithm SHA256
```

The default text folder is `tools/ai/outputs/bioclip2-0.1.0` relative to the repository. Use `--embeddings` to point to another local copy. Accept a run only after the command exits successfully and all comparisons pass. Logs and generated files belong in ignored local storage. Recheck the hash of each build because exporter metadata and serialization can vary.

## Checks and limits

- The first attempt stopped when Windows could not print the exporter's Unicode progress indicator. Disabling verbose export messages resolved this. The final export logged skipped constant folding for multi-output Split nodes and missing optional Triton FLOP counting. Neither prevented validation.
- ONNX full checking, shape and type checks, operator-domain inspection, independent checksum verification and a fresh native CPU session with synthetic input passed. All 23 unit tests passed, including rejection of bad shapes, numerical drift and reordered top-five results.
- Only static batch one was tested. The file requires substantial memory for loading and intermediate buffers. No GPU provider, browser, mobile or latency claims follow from these CPU checks. This local reference remains subject to the existing model attribution and redistribution review.
