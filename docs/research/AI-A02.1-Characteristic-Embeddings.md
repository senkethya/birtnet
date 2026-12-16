# AI-A02.1 — Characteristic text embedding research foundation

Local research only. See [AI-A01](AI-A01-Baseline-Evaluation.md) and [BN-DOC-005-A](../BN-DOC-005-A-Image-AI-Evaluation-v0.1.md). No characteristic descriptions were supplied, researched or inferred. No claim of improved accuracy follows from these checks.

## Six-species input

Copy the [blank JSON template](../../tools/ai/a02_template.json) into the ignored research directory. It contains Banded Kingfisher, Stork-billed Kingfisher, Black-backed Dwarf-Kingfisher, Bar-bellied Pitta, Blue Pitta and Fairy Pitta. Keep all six rows. They are default eligible in catalogue 0.2.2.

| Field | Meaning |
| --- | --- |
| `id` | Permanent species UUID. Must be unique and agree with both catalogue names. |
| `englishName`, `scientificName` | Catalogue identity checks. Only the scientific name enters named prompts. |
| `general`, `male`, `female`, `juvenile` | Arrays of independent, complete English visual prompts, one string per prompt. Leave unsupported groups empty. Omit taxon names in the supplied text to keep the comparison controlled. |
| `sources` | Array of checkable citations with page, section or URL supporting the row. |
| `status` | `draft` is ignored. `approved` requires sources and at least one prompt. Approval applies to the entire species row. Human review must establish identity, accuracy, source coverage and usage rights. |

The loader checks structure and required fields. It cannot verify statements or sources. Draft species and all other species retain their existing taxonomy vectors. Preserve reviewed inputs privately. No prompts are selected using a photograph's sex, age, label or prediction.

## How the vectors work

1. **Tokenization.** The pinned local OpenCLIP tokenizer cleans and lowercases text, splits it into pieces, maps UTF-8 bytes into symbols and joins frequent symbol pairs using its learned byte-pair merge table. Scientific names can span multiple tokens. Start and end tokens count toward the 77 positions. Short sequences are padded. The tool rejects overlong prompts, including the optional name prefix, before tokenization could truncate them.
2. **Text encoding.** BioCLIP 2's frozen text transformer processes token IDs with positional information and projects its pooled representation into the same 768-dimensional space as images. We use the pinned checkpoint in FP32 evaluation mode with gradients disabled. We encode up to 16 texts per batch.
3. **Normalization and ensembling.** Write U(x) = x / ‖x‖₂. A unit vector represents direction. Dot products between unit vectors give cosine similarities without favoring larger magnitudes. Each group prototype is U(mean(U(text vector))). Pooling takes the normalized mean of the nonempty group prototypes, giving groups equal weight even when they contain different numbers of prompts. A zero or nonfinite vector is rejected.
4. **Two prompt constructions.** The default encodes each supplied prompt verbatim. `--named` prepends `A photo of {scientificName}. ` before tokenization. This is different from adding a name vector after encoding, because the transformer reads the combined sentence in context.
5. **Weighting.** For taxonomy vector T and experimental vector C, use U((1 − w)T + wC), with 0 ≤ w ≤ 1. At zero use the original T exactly. At one use the experimental vector alone. A weight of 0.5 gives equal coefficients before normalization. It is a test setting, not an estimated optimum.
6. **Separate appearances.** With `--separate`, keep one prototype per nonempty group and apply the same weight to each. Use the maximum image cosine across those prototypes as that species' single score. This can capture different appearances, but additional prototypes also give a species more opportunities for a high score. Review incorrect promotions on other species. No prototype is a confirmed age or sex label.

The [research driver](../../tools/ai/a02.py) calls AI-A01 package validation, including the existing species embedding generator's manifest, UUID, scientific prompt, hash and unit-vector checks. It uses the same OpenCLIP model, tokenizer, prompt templates and normalization helpers. It retains the full 711-row package on disk. Only selected UUIDs receive temporary overrides. All 623 default competitors are scored in existing UUID order with double-precision accumulation and stable sorting. Similarities are uncalibrated. The application never loads these overrides.

## Run manually

Use PowerShell from the repository root with the existing [locked environment](../../tools/ai/README.md), AI-A01 outputs, local model files and staged production assets. Use fresh run names consisting of letters, digits and hyphens. The scripts refuse to overwrite an existing run. No installations or downloads are needed.

```powershell
Set-Location tools/ai
$py = '.\.venv\Scripts\python.exe'
& $py -B -m unittest discover
# Initial snapshot from AI-A01, then an incremental refresh from that snapshot.
& $py -B -u a02_images.py inventory-3
& $py -B -u a02_images.py inventory-4 inventory-3
# No input file means scientific-name verification and taxonomy-only replay.
& $py -B -u a02.py inventory-4 control-3
Copy-Item a02_template.json outputs/ai-a02-1/review-1.json
```

After supplying and reviewing prompts in the private copy, run only the intended experiment. A completely draft input is rejected. The following examples use the already prepared `inventory-2`.

```powershell
$inputFile = 'outputs/ai-a02-1/review-1.json'
& $py -B -u a02.py inventory-2 traits-1 --input $inputFile
& $py -B -u a02.py inventory-2 named-1 --input $inputFile --named
& $py -B -u a02.py inventory-2 mixed-1 --input $inputFile --weight 0.5
& $py -B -u a02.py inventory-2 groups-1 --input $inputFile --separate
```

Options can be combined. Compare control and experiment on the same inventory and identical splits. Stop on a nonzero exit. Disregard incomplete output folders.

## Private outputs and boundaries

Everything generated goes under `tools/ai/outputs/ai-a02-1/`, outside Git.

- [Inventory preparation](../../tools/ai/a02_images.py) rechecks source hashes under `D:/birdnet-photos` and `D:/birdnet-test-data`. It keeps unchanged AI-A01 records, computes visual hashes for additions and replacements, and rechecks pair flags. Changed photos must be in recognized research folders. Review unexpected folder names manually. The short spelling `Stork-billed Kingfishe` is an explicit research alias marked `checkLabel`. No folders were renamed.
- Each inventory has `manifest.json`, `pairs.json`, `info.json` and `images.npz`. The latter maps content hashes to normalized INT8 image features. Metadata includes changed encoding work, removed paths, model/config identity and cache digest. Reuse requires the same image bytes and compatible AI-A01 preprocessing, encoder and ONNX Runtime. Only the original uncropped pipeline is supported. Do not reuse this cache after changing preprocessing.
- Each text run records inputs, group order, flags, weight, candidate UUIDs and provenance in `settings.json`. Reviewed runs write `overlay.npz` with one array per approved UUID, shaped group count × 768, or 1 × 768 for pooled runs. `records.json` contains private AI-A01-style top-five scores, margins and full expected ranks by photo and split. Inference time is null because cached images were used. A control never writes replacement vectors.

## Verified local run

| Inventory or check | Observation |
| --- | --- |
| Roots | 117 test files and 198 library files, 315 total, 205 distinct hashes. The original 110 exact duplicates remain quarantined. No prior files disappeared. |
| Additions | Nine Stork-billed Kingfisher PNGs and 12 Bar-bellied Pitta PNGs. The AI-A01 heuristic flagged 102 possible screenshot-series pairs involving these additions. Confirm labels and encounters before treating them as independent. |
| Research photos | Banded 19, Stork-billed 9, Black-backed Dwarf 10, Bar-bellied 12, Blue 22, Fairy 12. All 84 are research cases. |
| Cache | First refresh reused 168 A01 INT8 vectors and encoded 33 more (21 additions and 12 previously unencoded Fairy Pittas). The second reused all 201. Both snapshot manifests and vector archives were byte-identical. |
| Replay | 195 unique images × 623 eligible species. Kept 111 historical evaluation, 51 validation, 21 new exploratory and 12 reference cases distinct. Five policy-excluded robins and one tentative warbler were cached but left unscored. Four library gulls remain under review. |
| AI-A01 agreement | All 162 overlapping scored cases retained target rank and ordered top five. Largest absolute difference among their top-five cosines was below 8 × 10⁻¹⁶. |
| Text verification | The same 81 taxonomy prompts per species reproduced all six stored vectors at cosine above 0.999999999998 using CPU FP32. The control uses the original matrix for ranking. |
| Overlay control | A private taxonomy-only fixture exercised the reviewed input path with the original 81 prompts per species. All six saved arrays passed UUID, shape and norm checks. The ordered top five stayed identical on all 195 replays. This fixture is solely a mathematical check. |
| Tests | 38 AI tests passed, including synthetic pooling, named prefix, weight endpoints and midpoint, invalid input, review gating, max aggregation, and unchanged non-target scores. |

The original overlap and encounter limitations in AI-A01 still apply. Reference and exploratory results must not be pooled into an independent accuracy estimate. No sex, age or visual characteristics were inferred from these photos. No training, production replacement or characteristic accuracy experiment took place.
