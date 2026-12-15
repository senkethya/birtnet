# BETA-01E — BioCLIP 2 INT8 image encoder

15 December 2026 · [FP32 reference](BETA-01D-ONNX-Image-Encoder.md) · [Quantizer](../../tools/ai/quantize_image.py)

**Suitable for a controlled browser feasibility test.** The file shrank 74.49% and the ordered top five matched on all five photos. Native CPU inference took about 60% longer per photo at the median. Browser latency, working memory and provider placement remain unverified.

## Operator decision

The [ONNX Runtime Web guide](https://onnxruntime.ai/docs/tutorials/web/) describes full ONNX operator coverage for WASM and a subset for WebGPU. Before conversion I checked the [WebGPU operator table](https://github.com/microsoft/onnxruntime/blob/main/js/web/docs/webgpu-operators.md). It lists the source operators and DequantizeLinear for opset 18. DynamicQuantizeLinear and MatMulInteger were absent, so dynamic integer MatMul would introduce a WebGPU coverage risk.

The single build uses **weight-only INT8 with FP32 computation**. It adds 97 standard [DequantizeLinear](https://onnx.ai/onnx/operators/onnx__DequantizeLinear.html#dequantizelinear-13) nodes. For each output channel, divide the maximum absolute value by 127, using scale 1 for a zero channel. Round the scaled weights to nearest even and clip to [-127, 127]. Store signed bytes, FP32 scales and signed zero points of zero. No calibration images are needed.

The 73 direct MatMul matrices use axis 1. The 24 combined attention matrices use axis 0 before Split and transpose. Together they store 302,776,320 weights as INT8. Convolution, biases, normalization, activations and projection arithmetic remain FP32. The graph retains all 193 MatMul nodes. Runtime optimizations may change execution.

## Local build

| Property | Value |
| --- | --- |
| Input | `tools/ai/outputs/beta-01d-fp32/bioclip2-image.onnx` |
| FP32 SHA-256 before and after | `8e8c781e6be700f945443682ad0499054e4b151653c58bdc3af5650b6020f7a0` |
| Output | `tools/ai/outputs/beta-01e-int8/bioclip2-image-int8.onnx` |
| INT8 SHA-256 | `e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b` |
| Conversion | 4.017 s including load and save, excluding verification |
| Graph | IR 10, standard opset 18, 1,118 nodes, 503 embedded initializers |
| Interface | `pixels` FP32 [1, 3, 224, 224] RGB NCHW → `embedding` FP32 [1, 768] L2-normalized |
| BioCLIP 2 revision | `2957b322090f9cb17ae72c71981c7218a28d81e0` |
| Catalogue | 0.1.0, 707 × 768 FP32, text SHA-256 `3da23b73269d0e5ab2b408246acb2746a3c76c4b3baed974e92d2ee088474a66` |

## Native comparison

Windows x64, ONNX 1.23.2, ONNX Runtime 1.32.0 CPUExecutionProvider, eight intra-op threads. Each model ran in a fresh process with one warm-up on the first image followed by one timed session.run per photo. Timings exclude decoding, preprocessing and ranking. Working sets include the worker runtime. Peak covers the worker lifetime through inference, including session creation. The conversion process is separate.

| Metric | FP32 | INT8 weights |
| --- | ---: | ---: |
| File bytes | 1,217,802,934 | 310,603,895 |
| Session initialization | 2.630 s | 1.606 s |
| Median inference | 671.2 ms | 1,072.2 ms |
| Baseline working set | 77.77 MiB | 78.20 MiB |
| Final working set | 1,306.41 MiB | 584.19 MiB |
| Peak working set | 1,832.61 MiB | 647.08 MiB |

Both sessions received identical tensors from the pinned OpenCLIP validation transform after EXIF correction and RGB conversion. FP32 reproduced each BETA-01D ordered top five. The earlier report lacks photo hashes, so reproducing the selection depends on unchanged folder contents. The tool checks the ordered FP32 UUIDs as a safeguard.

| Folder label | Embedding cosine | Max absolute score change | Changed positions / 707 | FP32 ms | INT8 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Common Kingfisher | 0.999904 | 0.001614 | 560 | 662.8 | 1159.6 |
| Red-headed Vulture | 0.999789 | 0.002604 | 602 | 649.5 | 1072.2 |
| Malaysian Plover | 0.999917 | 0.002401 | 538 | 746.0 | 1035.0 |
| Black-headed Parrotbill | 0.999672 | 0.003718 | 631 | 693.7 | 938.3 |
| Collared Owlet | 0.999884 | 0.002171 | 527 | 671.2 | 1125.3 |

Top-1 changes **0/5**. Top-five membership or order changes **0/5**. All outputs were finite with absolute norm error below 0.000001 before scoring. The comparison uses raw dot products against the validated unit vectors and stable descending sort in UUID row order. Lower ranks moved substantially. These comparisons measure agreement only. They cannot establish identification accuracy or calibrated confidence.

## Reproduce

Reuse the locked [AI environment](../../tools/ai/README.md), pinned OpenCLIP config, BETA-01C package under `outputs/bioclip2-0.1.0`, and BETA-01D file and sibling `verification.json`. No new packages are required. From the repository root in PowerShell 7, use a fresh run name.

```powershell
Set-Location tools/ai
$py = '.\.venv\Scripts\python.exe'
& $py -B -m unittest discover -v
if ($LASTEXITCODE -ne 0) { throw 'Tests failed' }
$root = 'D:\birdnet-test-data'
$folders = 'common kingfisher','Red-headed Vulture','malaysian plover','Black-headed Parrotbill','collared owlet'
$photos = foreach ($folder in $folders) {
    Get-ChildItem -LiteralPath (Join-Path $root $folder) -File -Filter '*.jpg' |
        Sort-Object Name | Select-Object -First 1 -ExpandProperty FullName
}
& $py -B quantize_image.py int8-rebuild @photos
if ($LASTEXITCODE -ne 0) { throw 'Quantization or verification failed' }
Get-FileHash outputs/int8-rebuild/bioclip2-image-int8.onnx -Algorithm SHA256
Get-Content outputs/int8-rebuild/verification.json
```

Accept only a successful run with its verification report. The ignored JSON stores both ordered UUID lists and timing arrays in photo order. A failed run may leave an incomplete directory. Keep generated artifacts local and retain the existing model licensing and distribution restrictions.

## Review and limitations

All 29 AI tests passed. ONNX full checking, interface and operator inventory checks, native inference and independent file hashes passed. Separate inspection verified all 97 signed weight tensors, scale lengths, positive scales and zero points.

No added operator was missing from the reviewed tables. Actual signed INT8 per-axis kernel support, graph optimization, fallback and device limits depend on the specific Web build. Dequantization can expand weights to FP32 and temporary buffers may coexist with the 296.21 MiB download. Native figures cannot predict browser or mobile memory. Verify loading and peak memory with full WASM before relying on optional WebGPU acceleration. No browser, GPU or mobile execution was performed here.
