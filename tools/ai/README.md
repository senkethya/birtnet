# BioCLIP 2 local inference · BETA-01B.2

This developer CLI ranks one local photo against a supplied list. It uses the NVIDIA GPU and the original FP32 model. It has no remote inference path. The [experiment report](../../docs/research/BETA-01B.2-Local-Inference.md) records the measured run and limitations.

## Prepare the environment once

From the repository root in PowerShell 7, use Windows x64, uv 0.12.14, an existing CPython 3.14.7 x64 and an NVIDIA driver compatible with CUDA 13.0. Reserve 25 GiB of disk for setup and caches. The lock targets this Windows configuration.

```powershell
Set-Location tools/ai
$env:UV_CACHE_DIR = "$PWD/.cache/uv"
$env:UV_HTTP_TIMEOUT = '600'
uv venv .venv --python 3.14.7 --no-python-downloads
uv pip sync requirements-win-cu130.lock --python .venv/Scripts/python.exe --torch-backend cu130 --require-hashes
uv pip check --python .venv/Scripts/python.exe
$py = '.\.venv\Scripts\python.exe'
& $py -c "import torch; x=torch.ones((256,256),device='cuda'); assert (x@x)[0,0].item()==256; print(torch.__version__,torch.version.cuda,torch.cuda.get_device_name())"
& $py -m unittest -v test_identify
./download.ps1
```

The tests need the packages only. The download script retrieves [the pinned Imageomics configuration and SafeTensors](https://huggingface.co/imageomics/bioclip-2/tree/2957b322090f9cb17ae72c71981c7218a28d81e0) into the ignored models folder. It checks SHA-256 against [checksums.json](checksums.json) before accepting either file and skips valid local copies. If a completed file fails verification, move it aside and retry. The model card declares MIT. Retain the applicable notices and review before redistribution. No model is bundled here.

Only regenerate the lock when intentionally changing dependencies. Review the diff and rerun the checks after syncing.

```powershell
uv pip compile requirements.in --python .venv/Scripts/python.exe --torch-backend cu130 --only-binary :all: --generate-hashes --output-file requirements-win-cu130.lock
```

## Run locally

Keep photos and private candidate files outside Git, for example under the ignored `tools/ai/private/`. Use a trusted local path and a UTF-8 JSON array like [demo.json](demo.json). Each entry has a unique UUID string `id` and a distinct nonblank scientific `name`. The fixture IDs belong only to this demonstration. For other lists use the established IDs for those taxa. Keep names short enough for CLIP's 77-token context.

```powershell
$py = '.\.venv\Scripts\python.exe'
& $py identify.py .\private\bird.jpg .\demo.json --repeat 3
```

The JSON lists every candidate in descending cosine order. A logit is the cosine multiplied by the learned positive scale. Neither score is a confidence percentage. The best available candidate may be wrong even for a non-bird. No threshold, rejection policy or taxonomy reconciliation is applied.

EXIF orientation is applied before RGB conversion. Supply a pre-cropped photo if needed. OpenCLIP's validation transform resizes the short side to 224 with bicubic filtering, center-crops to 224 square and normalizes RGB with the pinned configuration. Text prototypes are built once per invocation and reused for timed image passes. A long list increases startup cost. The tool writes no photos, embeddings or result files.

## Reproduce the public demonstration

The sample is [Mallard drake flight](https://commons.wikimedia.org/wiki/File:Mallard_drake_flight.jpg) by Erwin and Peggy Bauer, US Fish and Wildlife Service, marked public domain by Wikimedia Commons. Obtain it once while online. Leave it untracked.

```powershell
New-Item -ItemType Directory -Force private | Out-Null
curl.exe -fLsS -o private/mallard.jpg https://upload.wikimedia.org/wikipedia/commons/8/87/Mallard_drake_flight.jpg
if ((Get-FileHash private/mallard.jpg).Hash -ne 'F4594C42C6805878A4555F4B4202CE9D44A5CEE6B1E8B6CF674B241EB09FBB42') { throw 'Unexpected demo photo' }
```

Disconnect networking if available, then start a fresh process. The verifier also denies Python socket connections, DNS lookup and datagram sends through the audit hook. It is a diagnostic, not an OS firewall. The CLI uses Hugging Face offline mode and loads only from the checked local directory.

```powershell
$py = '.\.venv\Scripts\python.exe'
& $py verify_offline.py .\private\mallard.jpg .\demo.json --repeat 6
```

The first pass includes any first-use CUDA costs. Subsequent passes reuse the input tensor and text vectors. Timings synchronize GPU work and exclude Python package imports. Process memory uses Windows working-set counters. CUDA peaks describe PyTorch allocations and reservations, excluding the driver and other processes.
