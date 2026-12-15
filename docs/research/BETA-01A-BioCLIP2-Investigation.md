# BETA-01A — BioCLIP 2 technical investigation

Reviewed 2026-12-14 · Documentation only · [Evaluation plan](../BN-DOC-005-A-Image-AI-Evaluation-v0.1.md) · [Architecture](../BN-DOC-003-System-Architecture-v1.0.md) · [Beta roadmap](../BN-DOC-007-Beta-Roadmap-v1.0.md)

**Decision.** The owner selected BioCLIP 2 for the first experiment. BioCLIP 1 remains a fallback candidate requiring separate review. No production artifact, device minimum or distribution has been approved.

**Recommendation.** Prepare the species text vectors once on a development machine. Run one image encoder and a small matrix multiplication locally in the browser. Establish a full-precision reference, then try one image-only INT8 graph on WASM. Treat WebGPU as optional. The largest uncertainties are peak memory during session creation, operator coverage and ranking changes after quantization.

**Evidence key.** Verified facts below come from upstream source, configuration or repository metadata. Publisher claims describe third-party conversions. Calculations and planning estimates are labelled separately. No weight file was downloaded, hashed locally, converted or executed. No accuracy, latency, offline restart or device results exist from this investigation.

## 1. Checkpoint, license and file sizes

**Verified.** The [Imageomics model card](https://huggingface.co/imageomics/bioclip-2/blob/2957b322090f9cb17ae72c71981c7218a28d81e0/README.md) identifies the original BioCLIP 2 model. OpenCLIP uses `hf-hub:imageomics/bioclip-2`. Pin revision `2957b322090f9cb17ae72c71981c7218a28d81e0` for weights, tokenizer and configuration. Resolve a local snapshot at that revision before loading so a moving branch cannot silently change the experiment.

| Official file | Exact bytes | Role |
| --- | ---: | --- |
| `open_clip_model.safetensors` | 1,710,517,724 | Preferred development checkpoint, both encoders |
| `open_clip_pytorch_model.bin` | 1,710,639,510 | Alternative serialization, unnecessary for this plan |
| `open_clip_config.json` | 534 | Architecture and preprocessing |
| `tokenizer.json` | 2,224,081 | Tokenizer asset for development |

Source: [Hub file metadata](https://huggingface.co/api/models/imageomics/bioclip-2/revision/2957b322090f9cb17ae72c71981c7218a28d81e0?blobs=true). Hub-reported SHA-256 for the preferred file is `b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef`. Verify the bytes locally before any later conversion. The [official tree](https://huggingface.co/imageomics/bioclip-2/tree/2957b322090f9cb17ae72c71981c7218a28d81e0) contains no ONNX or quantized release.

**License.** The model card declares MIT. [MIT terms](https://opensource.org/license/mit) permit modification, commercial use and redistribution with copyright and permission notices retained in copies or substantial portions. Keep the complete applicable notices and disclaimer with any distributed conversion. The [Imageomics code license](https://github.com/Imageomics/bioclip-2/blob/49e1cf50e0341ed41d13353d23cbf963bdb1293a/LICENSE) covers the repository code. The model tree has no separate LICENSE file. Record the model card, source attribution and conversion history, confirm applicable weight notices before shipping and review third-party terms independently. This does not grant rights to training images, evaluation photos or taxonomy sources.

## 2. Encoder and preprocessing contract

**Verified configuration.** The [checkpoint configuration](https://huggingface.co/imageomics/bioclip-2/blob/2957b322090f9cb17ae72c71981c7218a28d81e0/open_clip_config.json) specifies a ViT-L/14 vision transformer with 24 blocks, width 1,024 and 14 × 14 patches. A 224 × 224 image yields 256 patches plus the class token. The text transformer has 12 blocks, width 768, 12 heads, a 49,408-token vocabulary and a 77-token context. Both projected embeddings have **768 components**. The visual hidden width is unsuitable for direct comparison with the text vectors.

**Derived count.** Using [OpenCLIP defaults](https://github.com/mlfoundations/open_clip/blob/ec78632c47ac8812d02c4ce720109d41dc81756e/src/open_clip/model.py) and [transformer definitions](https://github.com/mlfoundations/open_clip/blob/ec78632c47ac8812d02c4ce720109d41dc81756e/src/open_clip/transformer.py), 64 channels per head give 16 visual heads and the MLP width is 4,096. With d = 1,024, the expected visual count including projection is **303,966,208 parameters**. This sums patch weights (588d), class and position embeddings (258d), two outer layer norms (4d), 24 blocks of (12d² + 13d) and projection (768d). Confirm by counting the loaded visual parameters before export. This is an architectural calculation, separate from the dual-encoder file size.

**Inference transform.** Use the model card's OpenCLIP validation transform as the reference. Follow the [evaluation transform](https://github.com/Imageomics/bioclip-2/blob/49e1cf50e0341ed41d13353d23cbf963bdb1293a/src/open_clip/transform.py) and checkpoint values above.

1. For BirdNet, correct EXIF orientation once and apply the user's manual crop locally before model preprocessing. A square selection prevents a second crop from cutting off the bird.
2. Preserve aspect ratio, resize the shorter edge to 224 with bicubic filtering and center-crop 224 × 224. Use RGB, discard alpha and scale channel bytes to [0, 1].
3. In RGB order subtract `[0.48145466, 0.4578275, 0.40821073]` and divide by `[0.26862954, 0.26130258, 0.27577711]` per channel. Pack float32 NCHW `[1, 3, 224, 224]`.
4. Compare a browser tensor against the reference on the same image. Canvas filtering, color conversion and crop rounding can differ. Verify the graph's own transform boundary to avoid normalizing twice.

## 3. Official zero-shot method and reusable species vectors

**Verified implementation.** Imageomics' [zero_shot_iid.py](https://github.com/Imageomics/bioclip-2/blob/49e1cf50e0341ed41d13353d23cbf963bdb1293a/src/evaluation/zero_shot_iid.py) uses dataset class names and [prompt templates](https://github.com/Imageomics/bioclip-2/blob/49e1cf50e0341ed41d13353d23cbf963bdb1293a/src/training/imagenet_zeroshot_data.py). For each class, tokenize the prompts with the paired tokenizer, encode each, L2-normalize each vector, average them and L2-normalize again. Stack these prototypes as columns. Normalize the projected image vector and multiply its dot products by the checkpoint's exp(logit_scale). The evaluator ranks logits. [PyBioCLIP](https://github.com/Imageomics/pybioclip/blob/256e467401a57c5e2cd8acb1467fbd834d757e9d/src/bioclip/predict.py) also implements softmax over the candidate classes. Explicitly select BioCLIP 2 whenever using a library with configurable defaults.

**BirdNet proposal.** Start with reviewed scientific names in the upstream templates. This prompt choice needs evaluation on Cambodian birds. Compute vectors offline on the developer machine. Store one row per taxon as little-endian float32 [N, 768] with an ordered UUID list. At 1,000 taxa this takes 3,072,000 bytes plus metadata. Ship neither the text tower nor the tokenizer to the browser.

Bind checkpoint hash, tokenizer and template revisions, exact prompt inputs, taxonomy version, ordered permanent species UUIDs, vector format, learned scale, preprocessing, graph and file hashes in one compatible manifest. Reject missing or duplicate IDs, dimension mismatches, non-finite or zero vectors and mixed versions. Regenerate affected vectors when inputs change. Use UUIDs for lookup even if rows are reordered.

For a unit image vector x, compute cosine scores as matrix × x, then apply the saved scale for matching reference logits. Save raw top-five scores and candidate scope. Softmax changes with the candidate list and can assign high scores to an unrelated photo. Never interpret a cosine or restricted softmax as calibrated confidence. Keep unknown, non-bird and outside-catalogue cases in evaluation. Defer the roadmap's 70% display policy until comparable scores and rejection behavior are validated.

## 4. Image-only ONNX options

**Verified repository metadata, third-party conversion claims.** File sizes below are exact Hub-reported bytes from each repository's model API with `?blobs=true`. Links pin the reviewed revisions. All four declare MIT. The listed precision, interfaces and conversion methods come from the publishers. No graph was opened to confirm its operators, source revision, accuracy or runtime support.

| Community repository | File | Bytes | Publisher description |
| --- | --- | ---: | --- |
| [DrayPrescot](https://huggingface.co/DrayPrescot/bioclip2-onnx/tree/dd52d3d30abd66d4114246de946dca28684631d9) | `bioclip2-vision-fp16.onnx` | 608,910,301 | FP16, float32 I/O, normalized output |
| [fushanbobfan](https://huggingface.co/fushanbobfan/bioclip2-vitl14-image-onnx/tree/64ecf34f3565d92945dfd51ebba0cd4341a90cff) | `bioclip2_vitl14_image_int8.onnx` | 306,927,209 | Dynamic INT8, image → embedding |
| [chichama](https://huggingface.co/chichama/bioclip-2-onnx-int8/tree/aedd6fb54160bdca757abb027993744604f55323) | `bioclip2-image-int8.onnx` | 307,516,256 | INT8, pixels → unit embedding |
| [mahan-ym](https://huggingface.co/mahan-ym/bioclip-2-quantized/tree/28df31a338efac8366d66660aed4753a528eae8b) | `onnx/bioclip2_model_int8.onnx` | 306,917,008 | Dynamic signed INT8 |

The [published export script](https://huggingface.co/DrayPrescot/bioclip2-onnx/blob/dd52d3d30abd66d4114246de946dca28684631d9/export_onnx.py) demonstrates isolating the visual module, normalizing its output and converting to FP16 with opset 17. [INT8 export metadata](https://huggingface.co/fushanbobfan/bioclip2-vitl14-image-onnx/blob/64ecf34f3565d92945dfd51ebba0cd4341a90cff/export.json) reports a matching INT8 file hash and a rounded 304M count. Its FP32 filename is absent from that repository's file list. No verified image-only FP32 download size is claimed. These examples establish useful conversion leads but do not establish equivalence to the pinned checkpoint.

**Proposed reproducible export.** Prefer a controlled export to preserve provenance and text/image alignment. Use evaluation mode with gradients disabled. Wrap only OpenCLIP's visual tower including pooling and projection, followed by L2 normalization. Compare against the normalized OpenCLIP image feature. Exclude text, tokenization, preprocessing and logit scale from the graph.

Use [PyTorch ONNX export](https://docs.pytorch.org/docs/stable/onnx) with a fixed float32 input [1, 3, 224, 224] and output [1, 768]. Start with an exporter-supported opset such as 18 and record the actual opset, IR version and tool versions. Validate with the ONNX checker, inspect operators, initializers, external data and shapes, then compare desktop ONNX Runtime CPU with PyTorch on identical tensors. Retain this FP32 reference locally. Try [dynamic INT8 quantization](https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html) on constant-weight MatMul layers first, leaving convolution and normalization floating point. Repeat parity checks. Actual size and speed depend on which nodes convert.

## 5. Browser execution and offline operation

**Verified runtime capabilities and open tests.** [ONNX Runtime Web's support table](https://onnxruntime.ai/docs/get-started/with-javascript/web.html) lists WASM across major desktop and mobile browsers, including Android Chrome and iOS Safari. Its WebGPU coverage is narrower. Browser API availability alone cannot establish graph compatibility.

| Execution path | Proposed use | Required evidence |
| --- | --- | --- |
| WASM CPU | First portability test, one thread in a dedicated worker, batch one | Load and run the actual graph. Check SIMD, quantized kernels, startup, memory and responsiveness on Android and iOS. |
| WebGPU | Optional acceleration via `onnxruntime-web/webgpu` on a secure origin | Request an adapter, check limits and [shader-f16](https://developer.mozilla.org/en-US/docs/Web/API/GPUSupportedFeatures) for native half precision. Measure actual node placement, transfers and device loss. |
| Unsupported device | Release the failed session and retry a validated local WASM path if memory permits | Otherwise explain unavailability and leave the directory usable. Never send photos to a service. |

The [WebGPU kernel list](https://github.com/microsoft/onnxruntime/blob/main/js/web/docs/webgpu-operators.md) includes Conv, MatMul, Softmax and LayerNormalization. DynamicQuantizeLinear and MatMulInteger were absent from the reviewed list. Inspect the final graph against the exact runtime release. Mixed WASM execution or session failure is possible. An INT8 file need not accelerate on GPU. Consider FP16 only after a measured need and provider-specific tests.

Follow [runtime flags](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html). Set WASM threads to one initially. Multithreading needs browser support and cross-origin isolation. For WebGPU load the runtime inside a dedicated worker because ORT's proxy worker is incompatible. Keep provider handling behind the inference adapter and ranking outside React.

**Later offline gate.** Load the AI package only on request. Keep matching JS, worker, WASM binaries, graph, any external data, vectors and mapping locally available without CDNs. Verify sizes, hashes and versions before activating a staged cache. Test cold restart with networking disabled, eviction, cancellation, incomplete updates and recovery before promising offline readiness. A warm session proves only local execution.

## 6. Mobile memory and local development

**Calculated estimates, no device measurements.** One MiB is 1,048,576 bytes. A float32 input uses 0.574 MiB. A decoded 12-megapixel RGBA photo alone uses about 46 MiB. Bound decode size where possible and release intermediate canvases. At batch one a single 16-head float32 attention matrix of 257 × 257 values per head is about 4 MiB. Kernels can reuse buffers or allocate more.

| Scenario | One payload | Two to three simultaneous payload-sized buffers |
| --- | ---: | ---: |
| INT8 using the 306,927,209-byte file | 293 MiB | 585–878 MiB |
| FP16 using the 608,910,301-byte file | 581 MiB | 1,161–1,742 MiB |
| FP32 using 303,966,208 × 4 raw weight bytes | 1,160 MiB | 2,319–3,479 MiB |

The last column models overlapping download, parse and session copies. It is a planning scenario, neither a measured peak nor an upper bound. Add runtime heaps, decoded images, temporary activations, possible dequantization, prepacked weights and GPU allocations. Budget for roughly 1 GiB or more of process headroom in the first INT8 test. Device RAM does not guarantee per-tab availability. [ORT large-model constraints](https://onnxruntime.ai/docs/tutorials/web/large-models.html) include a 2 GB protobuf limit and a 4 GB WASM32 address space. Mobile browsers can terminate a tab much earlier. Measure peak process and GPU memory where available during load, first run, repeated runs and disposal. Record unavailable metrics explicitly.

**Proposed local setup, untested minimum.** Browser-only testing with prepared assets needs the existing Node 22.19/npm project, a compatible pinned ORT Web package, a current WASM-capable browser and localhost or HTTPS. No Python or GPU is required on the phone. Test on a real target phone before drawing feasibility conclusions.

For a controlled export and text preparation, use a 64-bit CPU machine, an isolated Python environment (3.11 proposed), compatible pinned PyTorch CPU, torchvision, Pillow, open_clip_torch, safetensors, ONNX, ONNX Script and ONNX Runtime CPU. No CUDA, training or backend is required. Allow approximately 16 GiB RAM and 10 GiB free disk as initial planning targets for simultaneous model copies, packages and export intermediates. These are estimates, not validated hardware requirements.

## 7. Minimal BETA-01B recommendation — pending approval

1. Use one verified checkpoint, a small reviewed candidate list with stable UUIDs, a permitted bird image and a non-bird control. Keep private files outside Git. Produce reference tensors, vectors, scale and raw rankings locally.
2. Export and check the FP32 visual reference on desktop. Derive one INT8 graph. Compare identical inputs first, then test browser preprocessing separately. Record maximum absolute error, cosine agreement and top-k changes across PyTorch, desktop ORT and browser WASM.
3. Run a developer-only browser probe on desktop and one target phone. Record exact artifact hashes, runtime, provider, device, browser, initialization, first and repeated latency, memory observations and failures. Disable networking after local loading and verify inference without outbound requests.
4. Stop for review. Require finite unit-length 768-component outputs, explain any ranking changes and report whether the phone completes repeated runs without termination. Do not infer accuracy from this pilot. Defer public UI, catalogue changes, service worker, full offline packaging, calibration and additional models.
