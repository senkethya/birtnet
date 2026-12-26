# R12 · Official BioCLIP integration

## Scope and sources

This is a classifier compatibility check on four local photographs, not an accuracy estimate. The image encoder remains the existing BioCLIP 2 ViT-L/14 conversion. The production app never contacts Python or Hugging Face.

- [pybioclip source](https://github.com/Imageomics/pybioclip) and [documentation](https://imageomics.org/pybioclip/). The unchanged installed 2.1.6 implementation in `bioclip/predict.py` defines the reference. Explicit `BIOCLIP_V2_MODEL_STR` selects `hf-hub:imageomics/bioclip-2`.
- [Model](https://huggingface.co/imageomics/bioclip-2/tree/2957b322090f9cb17ae72c71981c7218a28d81e0) at `2957b322090f9cb17ae72c71981c7218a28d81e0`. The existing SafeTensors and config pins are in `tools/ai/checksums.json`. The BETA-01E INT8 ONNX SHA-256 remains `e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b`.
- [TreeOfLife-200M embeddings](https://huggingface.co/datasets/imageomics/TreeOfLife-200M/tree/5f2dc493b3dc0e544438a04038ab15faa646b749/embeddings) at `5f2dc493b3dc0e544438a04038ab15faa646b749`. The reference loads all 867,455 taxa, including non-birds. The NPY is 2,664,821,888 bytes and the names JSON is 91,586,174 bytes. Both SHA-256 pins are in `tools/ai/r12.py`. See [notices](../../THIRD_PARTY_NOTICES.md) before distribution. The existing Cornell clearance issue remains open.

## What changed

BirdNet B uses the shorter-edge bicubic resize and center crop, 81 scientific-name templates per species, normalized prompt ensembling and cosine ranking on a UUID-linked matrix. Its 623 default candidates are an occurrence policy. They do not measure published embedding coverage.

TreeOfLifeClassifier uses an RGB float tensor and antialiased bilinear resize directly to 224 × 224, including for non-square photographs. The browser implements the separable triangle kernel without intermediate byte rounding. Both paths use the same CLIP channel means and deviations in CHW order. Apply EXIF orientation before passing the RGB image to Python, matching the browser. A manual crop selects the source pixels before this transform. Transparent images and colour-managed decoding can differ between Pillow and canvas.

Use normalized 768-dimensional image features and the published species columns in source order. Apply the selected candidate mask **before** softmax. For a dot product s, the official logit is exp(model.logit_scale) × s. Subtract the largest logit for numerical stability. Softmax is monotonic, so the existing descending cosine order also gives the probability ranking. For order, family and genus, sum species probabilities strictly above 1e-9 by full TreeOfLife ancestor path, without renormalization. Do not group by local eBird names. The label “Match score” continues to show visual similarity. The conditional softmax distribution depends on the candidate pool and is not calibrated confidence.

## Mapping

All 711 UUIDs are audited before applying the occurrence policy. Only Aves binomials are indexed. The generated `mapping.json` gives status and historical hits for every UUID. `official.json` links accepted rows to the original global column and exact lineage.

| Result | Count | Rule |
| --- | ---: | --- |
| Exact, accepted | 598 | Unique current scientific name without a known conflicting historical concept |
| Verified synonym | 6 | A single SAME_CONCEPT historical mapping to the current UUID |
| Ambiguous or pending review | 79 | Includes 7 reused exact names and 72 with only unverified or conflicting historical evidence |
| Unsupported | 28 | No matching name in the checked sources |

There were 605 literal matches before review. Held exact names are Apus pacificus, Tyto javanica, Cymbirhynchus macrorhynchos, Pycnonotus plumosus, Sturnia malabarica, Myophonus caeruleus and Saxicola maurus. Verified older names are Emberiza rutila, E. aureola, E. pusilla, E. spodocephala, E. melanocephala and E. bruniceps. A legacy guide entry alone is insufficient. An exact name is a lexical match, not independent verification that taxonomic limits coincide worldwide. Further reconciliation could increase coverage.

The filtered reference can use all 604 mapped catalogue members. Production intersects these with verified Cambodian occurrence, yielding 542 recorded and 38 more optional potential species. The other 24 mapped species remain outside production eligibility. No changes to taxonomy, regional policy, model weights, research embeddings or rankings.

## Reproduce from the repository root

Start with the pinned Windows AI environment, model files and BETA-01D/01E outputs. Run the browser capture with the original staged local encoder and catalogue. Keep the same ordered local files throughout. The default export runs offline after the first download. The Python script makes hard links to the local model in an isolated same-volume Hub cache. It verifies both model files and both TreeOfLife files. Allow several GB of free memory for the unfiltered CPU reference.

```powershell
$py = 'tools/ai/.venv/Scripts/python.exe'
uv pip install --python $py -r tools/ai/requirements-r12.in
uv pip check --python $py
& $py tools/ai/r12.py --download
npm run prepare:ai
$photos = @('path/to/landscape.jpg', 'path/to/portrait.png', 'path/to/square.jpg', 'path/to/second-landscape.jpg')
node scripts/check-r12.mjs @photos
& $py tools/ai/r12.py --global-first --compare @photos
node scripts/check-r12.mjs
& $py -m unittest discover -s tools/ai -p test_r12.py
npm test
npm run lint
npm run build
node scripts/check-offline.mjs $photos[0]
```

For an export alone after setup run `& $py tools/ai/r12.py`. The optional global pass covers the first photo. Put any desired global query first. Each photo is also evaluated under the entire mapped catalogue and both production scopes. The reference uses the installed classifier's own image, probability, filter and rank formatting methods. CPU execution disables Torch compilation. For this run the Hub files were obtained by revision-pinned HTTP downloads (byte ranges for the matrix) into the same verified snapshot location.

Keep `tools/ai/outputs/r12/` private. The private subdirectory includes the Hub cache, browser features with input hashes, global output, full reference with local file paths, and parity results. Only `official.f32` (1,855,488 bytes, little-endian row-major) and `official.json` (116,945 bytes) are additional browser assets. The installer checks both before activation. Hashes are pinned in `src/infrastructure/release.ts`. The global matrix is never staged. The original B vectors are retained. New installations default to TreeOfLife. Clear the TreeOfLife checkbox to use B. Existing protocol 1 installs can continue using B offline pending an explicit update. Research always uses its original preprocessing and ranking.

## Measurements

None of the 604 published vectors equalled B byte for byte. Their paired dot products ranged from 0.589115 to 0.984268 with median 0.922704. The exponentiated scale from the checkpoint was 100.00000762939453. These are measured values, not assumptions about training prompts.

Each photo supplied three parity checks in Chrome. The browser scored the same PyTorch features as Python under both production masks and the same WASM features under the recorded mask. All 12 matched candidate UUID membership and ordered top five species, orders, families and genera. Maximum absolute differences were 1.16e-7 or less for dot products and 1.11e-6 or less for species probabilities. Acceptance tolerances were 1e-5 for cosine and 1e-4 for probabilities including grouped scores. Identical features isolate classifier arithmetic from image decoding, preprocessing and encoder differences.

End-to-end recorded-scope results follow. The probability difference is the largest absolute difference over 542 species between the browser feature reference and the Python FP32 feature reference.

| Folder label | Top species in all four paths | Python top probability | Browser vs FP32 feature cosine | Max probability difference |
| --- | --- | ---: | ---: | ---: |
| Banded Kingfisher | Halcyon coromanda | 0.604611 | 0.999775 | 0.038249 |
| Asian Barred Owlet | Glaucidium cuculoides | 0.982082 | 0.999921 | 0.000537 |
| Common Kingfisher | Alcedo atthis | 0.947943 | 0.999938 | 0.002516 |
| Fairy Pitta | Pitta nympha | 0.986431 | 0.999918 | 0.000479 |

The first photo is an error shared by all four paths. Lacedo pulchella ranked third. On this photo the unrestricted global classifier returned Pachyramphus cinnamomeus first (0.127078). All four paths agreed on the ordered species top five and the winning order, family and genus for every image. The two INT8 paths changed three family positions and two genus positions in the first photo's top five. All other checked group positions matched. Small score changes can shift close ranks, and learned scaling can magnify differences.

| Execution | Mean ms | Encoder bytes | Minimum feature cosine vs PyTorch | Max cosine score difference | Max probability difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| PyTorch FP32 CPU | 607 | full checkpoint | 1 | 0 | 0 |
| ONNX FP32 CPU | 499 | 1,217,802,934 | ≈1 | 0.00000102 | 0.00000223 |
| ONNX INT8 CPU | 884 | 310,603,895 | 0.999592 | 0.0043073 | 0.020100 |
| Chrome WASM INT8 | 1,698 | 310,603,895 | 0.999775 | 0.0030253 | 0.038249 |

One run per image, no speed claim. Python feature calls include the transform. ONNX timings cover encoder runs only. Browser features include browser decoding and resizing differences. WebGPU, mobile devices, global on-device classification and broad accuracy evaluation were not tested. No regional prompts, reference-image scores, adaptive methods or learned adjustments enter this path.

## Production verification

The production build and Chrome offline harness passed on the first sample. Total AI release size was 345,451,299 bytes (329.4 MiB) including the runtime, catalogue and both classifiers. The two new files add 1,972,433 bytes. The test cancelled after the smaller assets, retried, then closed Chrome and stopped the server. After offline restart the same five suggestions appeared, with a 2.12 s model load and 2.06 s inference. The original classifier returned Monticola gularis first for that input. Re-enabling TreeOfLife with potential species returned Halcyon coromanda. Cropping, navigation, bilingual layouts, session reuse and removal passed. Browser storage persistence was not granted in the automated profile, so eviction remains possible.

Two Python mapping tests and all 114 Vitest tests passed. The full suite passed three consecutive times after changing the mock Cache API to serve fresh responses from stored bytes. The previous test double intermittently cloned a consumed response. TypeScript, lint and the production build passed.

## Files

- Reference and package generation in `tools/ai/r12.py`, `tools/ai/requirements-r12.in` and `tools/ai/test_r12.py`.
- Offline packaging and verification in `scripts/data/prepare-ai.mjs`, `scripts/data/offline.ts`, `scripts/check-r12.mjs` and `scripts/check-offline.mjs`.
- Transform, classifier and service in `src/modules/identification/{preprocess,official,service}.ts`.
- Installation and inference in `src/infrastructure/{release,assets,installer,identify.worker}.ts`.
- Identify controls and dispatch in `src/app/App.tsx`, `src/app/labels.ts` and `src/app/runtime.ts`.
- Regression coverage in `tests/{official,installer,runtime}.test.ts`, this report and `THIRD_PARTY_NOTICES.md`.
