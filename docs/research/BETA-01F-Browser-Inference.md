# BETA-01F — Local browser identification

15 December 2026 · Internal desktop feasibility build

## Run locally

Use Node 22.12+ in the 22 LTS line (tested 22.19.0), npm and current desktop Chrome. From the repository root in PowerShell, install once and stage the existing files before starting Vite.

```powershell
npm ci
npm run prepare:ai
npm run dev -- --host 127.0.0.1
```

Open the printed loopback URL. Click **Load model** for WASM. To request WebGPU, tick WebGPU before loading. Choose a local JPEG, PNG or WebP, check the preview and click **Identify**. A new photo replaces the previous results. Unload releases the worker and its session. Cancel during a load or prediction also unloads it. Use a secure context such as localhost for Web Crypto and WebGPU.

For a local production build run `npm run build` after staging, then `npm exec -- vite preview --host 127.0.0.1`. Keep both servers on loopback. Do not distribute this local build. The ignored `dist` includes the model and catalogue after staging. Review licensing before any external release.

### Required local inputs

[prepare-ai.mjs](../../scripts/data/prepare-ai.mjs) copies just five files into ignored `public/local-ai/`. No model download or conversion occurs. Re-run after restoring the approved files. A build without these assets can display the page but cannot identify a photo.

| Source | Staged name |
| --- | --- |
| `data/master/birds.json` | birds.json |
| `data/master/manifest.json` | dataset.json |
| `tools/ai/outputs/bioclip2-0.1.0/manifest.json` | embeddings.json |
| `tools/ai/outputs/bioclip2-0.1.0/text.f32` | text.f32 |
| `tools/ai/outputs/beta-01e-int8/bioclip2-image-int8.onnx` | encoder.onnx |

[Asset pins](../../src/infrastructure/assets.ts) bind all five inputs. JSON digests cover parsed documents serialized by JSON.stringify in their checked-in key order. These browser pins supplement the canonical dataset digest. The embedding manifest binds UUID rows, prompt templates, model revision, scientific names and vector hashes. The loader validates release compatibility and unit norms before use.

- [BETA-01C catalogue and text](BETA-01C-Cambodian-Dataset.md), dataset 0.1.0, 707 × 768 little-endian FP32, SHA-256 `3da23b73269d0e5ab2b408246acb2746a3c76c4b3baed974e92d2ee088474a66`. Retain [AviList attribution and notices](../../THIRD_PARTY_NOTICES.md).
- [BETA-01D source](BETA-01D-ONNX-Image-Encoder.md), Imageomics BioCLIP 2 revision `2957b322090f9cb17ae72c71981c7218a28d81e0`. [BETA-01E encoder](BETA-01E-INT8-Quantization.md), 310,603,895 bytes, SHA-256 `e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b`.
- ONNX Runtime Web 1.31.1 from npm, MIT. The worker loads the matching Asyncify module and WASM binary locally. See [ONNX Runtime Web deployment](https://onnxruntime.ai/docs/tutorials/web/deploy.html).

## Implementation and boundaries

The main thread owns a revocable object URL for preview and sends the selected File to a dedicated module worker. Only explicit loading starts the worker. The runtime reuses a single session across photos. A WebGPU initialization or execution failure terminates that worker and retries once with a fresh WASM session, including a pending photo. This can refetch the model. A 120-second watchdog applies per load or prediction. Asset validation errors stop both paths.

The worker applies EXIF orientation at decode, reads RGB, resizes the short side to 224 with a separable antialiased bicubic filter and rounds the center crop offset to even. It normalizes RGB using the pinned OpenCLIP constants and constructs a float32 [1, 3, 224, 224] tensor. Unit-length output [1, 768] is scored against all validated unit vectors. Stable descending order preserves manifest order on exact ties. Results carry permanent UUIDs and show English and scientific names, potential occurrence where applicable and six-decimal raw cosine scores. Khmer UI uses canonical English species names while Khmer names are missing.

The five entries are suggestions even for a non-bird image. No calibration, threshold, manual crop, directory, persistent installation or external inference is included. Photos and metadata are never written to the catalogue or sent to an HTTP endpoint.

## Measured browser results

Headless Chrome 159.0.8154.59 on Windows x64, 390 × 844 CSS viewport, cross-origin isolated, up to four WASM threads. Each session loaded on request and processed the five BETA-01D/E JPEGs in order, once each without a warm-up. There were zero startup model requests, one encoder request per session and no intercepted request violations. Both providers reproduced the native INT8 top one and ordered top five on **5/5**. The development preprocessing comparison found zero differing elements on all five. Agreement measures portability only. It does not establish correct species identification.

| Session | Load | Median inference | Median processing |
| --- | ---: | ---: | ---: |
| Vite development, WASM | 4.43 s | 2.85 s | 3.07 s |
| Production preview, WASM | 22.50 s | 3.13 s | 3.31 s |
| Production preview, WebGPU | 23.19 s | 0.08 s | 0.31 s |

Load includes worker startup, loopback asset transfer, checksums, runtime setup and session creation. Server behavior affects these measurements. Inference includes tensor setup, session execution and output readback. Processing also includes image decoding, preprocessing and ranking. WebGPU completed without application fallback. Per-operator device placement was not profiled.

| Photo folder | Built WASM inference | Built WebGPU inference | Max WASM score error | Max WebGPU score error |
| --- | ---: | ---: | ---: | ---: |
| Common Kingfisher | 3.40 s | 0.52 s | 0.0003514 | 0.0003524 |
| Red-headed Vulture | 3.16 s | 0.08 s | 0.0009271 | 0.0009271 |
| Malaysian Plover | 3.11 s | 0.10 s | 0.0007926 | 0.0007936 |
| Black-headed Parrotbill | 3.13 s | 0.06 s | 0.0016928 | 0.0016918 |
| Collared Owlet | 3.00 s | 0.08 s | 0.0006438 | 0.0006438 |

Both WASM runs displayed identical scores. Errors include six-decimal rounding. The first WebGPU prediction took longer than later ones. These are single-session observations, not promised latency.

### Resource limits

One working-set snapshot during WASM inference showed 1,528 MiB for the largest Chrome process launched by the test. This is neither peak nor total process-tree memory. GPU memory was not isolated. The 296.21 MiB model, 28,747,738-byte runtime binary, checksum copies, decoded images and runtime allocations all require space. Allow additional disk for copies in public and dist. Full-resolution decoding can exhaust memory before the 64 MP canvas processing limit. Browser decoders and transparent or color-managed images can differ from Pillow. No automatic model cache or offline installation is provided.

## Reproduce browser checks

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` from the root. The [browser check](../../scripts/check-browser.mjs) uses locked playwright-core 1.66.0 and installed Chrome, runs loopback Vite and closes both on exit. Reference mode requires the existing Windows Python environment, pinned OpenCLIP config and BETA-01E verification JSON. The [native helper](../../tools/ai/browser_reference.py) transfers tensors over a local pipe. Do not save or share its stdout.

```powershell
$root = 'D:\birdnet-test-data'
$folders = 'common kingfisher','Red-headed Vulture','malaysian plover','Black-headed Parrotbill','collared owlet'
$photos = foreach ($folder in $folders) {
    Get-ChildItem -LiteralPath (Join-Path $root $folder) -File -Filter '*.jpg' |
        Sort-Object Name | Select-Object -First 1 -ExpandProperty FullName
}
node scripts/check-browser.mjs --reference @photos
node scripts/check-browser.mjs --built --gpu --reference @photos
node scripts/check-browser.mjs --built @photos
```

The helper checks native ordered UUIDs against the earlier five samples. Leave the original photo folders unchanged. The development test reprocesses the same preview blob with the worker's TypeScript transform in the page and compares all 150,528 normalized float32 elements per photo with Python. Both reference runs compare the actual UI's ordered scientific names and report maximum displayed top-five score drift. Examine the printed provider since an unavailable WebGPU session can fall back. Browser tests reject non-loopback or non-GET requests intercepted by Playwright, count encoder requests, recover from invalid JPEG input and check corrupt-manifest rejection. No test sends photos to a server.

## Review notes

- The initial dev load triggered a Vite dependency refresh. Explicit optimization fixed it. The initial bundled WebGPU test timed out. Giving ORT threads their own local module URL resolved the timeout. ESLint initially scanned Python vendor JavaScript. Only the local AI environment and dependency cache were added to its exclusions.
- Strict TypeScript, ESLint, seven Vitest tests, production build and all three final Chrome runs passed. Automated unit checks cover stable ranking, normalization, manifest mapping, invalid outputs, single loading, cancellation, fallback and timeouts. The fallback failure path used mock workers. Both real providers succeeded on this machine.
- Desktop and narrow layouts were inspected, including a Khmer width check. Khmer copy needs owner language review. No mobile device, other browser, persistent offline reload or broader accuracy evaluation was tested.
