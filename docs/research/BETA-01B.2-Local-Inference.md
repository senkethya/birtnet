# BETA-01B.2 — Local BioCLIP 2 GPU inference

15 December 2026 · Developer experiment · [Setup and reproduction](../../tools/ai/README.md) · [BETA-01A](BETA-01A-BioCLIP2-Investigation.md) · [Evaluation plan](../BN-DOC-005-A-Image-AI-Evaluation-v0.1.md)

**Result.** The official BioCLIP 2 checkpoint ranked the labelled mallard first among five candidates in two fresh offline-guarded processes. This demonstrates local NVIDIA inference for one public photograph. It gives no estimate of general accuracy or mobile performance.

## Reproduction record

- Windows 11 x64, Core i9-14900HX, 32 GiB RAM, RTX 4070 Laptop GPU (8,188 MiB), NVIDIA driver 617.71, compute capability 8.9.
- Used the approved BETA-01B.1 environment with uv 0.12.14, CPython 3.14.7, PyTorch 2.14.1+cu130, torchvision 0.29.1+cu130 and OpenCLIP 4.3.0. Added psutil 7.2.2 for process working-set measurements. The [Windows lockfile](../../tools/ai/requirements-win-cu130.lock) pins 38 packages with hashes.
- [Imageomics BioCLIP 2](https://huggingface.co/imageomics/bioclip-2/tree/2957b322090f9cb17ae72c71981c7218a28d81e0), revision `2957b322090f9cb17ae72c71981c7218a28d81e0`. The 1,710,517,724-byte `open_clip_model.safetensors` file hashed locally to SHA-256 `b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef`, matching the upstream value in BETA-01A. [Checksums](../../tools/ai/checksums.json) also pin the 534-byte config. No alternative checkpoint was obtained.
- [Mallard drake flight](https://commons.wikimedia.org/wiki/File:Mallard_drake_flight.jpg), Erwin and Peggy Bauer, US Fish and Wildlife Service. Public-domain source label *Anas platyrhynchos*. Full image without manual cropping. No owner photos were used. The [candidate list](../../tools/ai/demo.json) is a five-label developer fixture with demonstration UUIDs only.

## Method

OpenCLIP loaded the checked directory with pretrained weights required, evaluation mode, FP32 and inference mode. Applied EXIF orientation, RGB conversion and the [checkpoint validation transform](https://huggingface.co/imageomics/bioclip-2/blob/2957b322090f9cb17ae72c71981c7218a28d81e0/open_clip_config.json). The final tensor was 1 × 3 × 224 × 224.

Followed [Imageomics zero-shot scoring](https://github.com/Imageomics/bioclip-2/blob/49e1cf50e0341ed41d13353d23cbf963bdb1293a/src/evaluation/zero_shot_iid.py) using the paired OpenCLIP tokenizer. The [81 upstream prompts](https://github.com/Imageomics/bioclip-2/blob/49e1cf50e0341ed41d13353d23cbf963bdb1293a/src/training/imagenet_zeroshot_data.py) match one additional opening template followed by OpenCLIP's 80 ImageNet templates. Encoded in batches of at most 16, L2-normalized each vector, averaged by candidate and normalized the mean. Reused the five 768-dimensional prototypes across image passes within each process. The normalized image vector produced cosine scores. The checkpoint's exponentiated logit scale was 100.0.

## Observed rankings

First guarded run, rounded to six decimals. Both runs returned the same order.

| Rank | Scientific name | Cosine similarity | Scaled logit |
| ---: | --- | ---: | ---: |
| 1 | Anas platyrhynchos | 0.699553 | 69.955254 |
| 2 | Anas crecca | 0.627565 | 62.756515 |
| 3 | Branta canadensis | 0.608711 | 60.871100 |
| 4 | Cygnus olor | 0.590124 | 59.012353 |
| 5 | Ardea cinerea | 0.589466 | 58.946633 |

These are raw scores. No percentage, softmax, confidence threshold or rejection rule was used. The CLI ranks the supplied list even when the correct bird is absent. No independent review of the source label, training overlap analysis, non-bird evaluation or calibration was performed.

## Observed resource use

| Measurement | Run 1 | Run 2 |
| --- | ---: | ---: |
| Read inputs and decode (ms) | 182.780 | 104.821 |
| Verify config and weights (ms) | 1,299.091 | 1,245.743 |
| CUDA, model and tokenizer initialization (ms) | 6,107.742 | 5,742.062 |
| Text prototypes for five candidates (ms) | 1,928.815 | 3,427.150 |
| Image preprocessing and transfer (ms) | 68.506 | 57.540 |
| First image and similarity pass (ms) | 145.757 | 159.370 |
| Median of five warm passes (ms) | 51.178 | 50.670 |
| Peak process working set (MiB) | 2,489.9 | 2,902.8 |
| Process working set after ranking (MiB) | 1,288.5 | 1,704.6 |
| Peak CUDA allocated (MiB) | 1,685.1 | 1,685.1 |
| Peak CUDA reserved (MiB) | 1,746.0 | 1,746.0 |

Warm samples in ms were 56.115, 50.755, 51.178, 50.770, 51.680 and 46.755, 50.670, 50.849, 51.306, 50.534 respectively. Model initialization excludes Python startup, imports and file verification. The synchronized image pass includes encoding, normalization, similarity and transfer of scores to the CPU. Warm timings reuse the same image tensor and omit decoding, prompt encoding and sorting. PyTorch peak counters exclude non-PyTorch GPU allocations. OS file caches were not flushed.

## Verification and limitations

- Verified an actual CUDA matrix product on the RTX 4070. Multiplying two 256 × 256 all-ones matrices yielded 256 at the checked element.
- Dependency consistency passed after installation. One lockfile generation attempt timed out while uv held the PyTorch download lock. Retrying after installation succeeded.
- Seven unit tests passed, covering EXIF and RGB handling, corrupt input, invalid or duplicate candidates, missing or corrupt assets, exact prompt expansion, vector normalization and ranking. A CLI run before the download completed correctly rejected the partial checkpoint.
- Two guarded invocations used an empty Hugging Face cache path, offline mode, local files and a self-tested Python audit hook. Neither attempted an audited network operation. Verified the expected top UUID on the second run. This is process-level evidence, with no system-wide network change or packet capture.
- No weights, caches, photos or generated result files belong in Git. This experiment changes no application behavior and establishes no browser or release claims.
