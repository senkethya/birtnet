# AI-A01 — BioCLIP 2 baseline and difficult cases

16 December 2026 · Offline research · [Evaluation protocol](../BN-DOC-005-A-Image-AI-Evaluation-v0.1.md) · [Earlier 31-way pilot](BETA-01B.3-Bird-Evaluation.md) · [FP32 conversion](BETA-01D-ONNX-Image-Encoder.md) · [INT8 weights](BETA-01E-INT8-Quantization.md)

**Main finding.** All three reported confusions occurred in native FP32. Conversion alone cannot explain them. The most urgent dataset problem is overlap. Only seven historical test files are absent from the photo library, all from two leaf warbler species.

## Data boundary

- `D:/birdnet-test-data` has 117 photos in 31 folders. Its relative-path and content digest still matches BETA-01B.3. `D:/birdnet-photos` has 177 photos in 34 folders. Ten .dat sidecars were ignored. Together these cover 36 nominal species and 184 distinct file hashes.
- Each root is internally byte-unique. **110/117 test photos also occur in the reference library**. The proposal quarantines those 110 library copies. None of the reference photos supplied text prototypes or classifier inputs for another image.
- The proposed manifest assigns 116 historical files to evaluation (111 scorable and five policy checks), 51 priority files to exploratory validation, 12 Fairy Pittas to reference, five files to label review and 110 to quarantine. These are proposed roles only. Never use validation photos as support examples for the same comparison.
- Six additional pairs among unique files have 64-bit grayscale difference hashes within six bits (Black-throated Tit ×2, Malaysian Plover ×2, Blue Pitta ×1, Fairy Pitta ×1). A further 236 same-label pairs share a camera prefix within 100 frames or belong to a screenshot series. The private pair log also includes links involving quarantined copies. These are review signals, not verified duplicates or encounters. No flagged pair bridges active splits. The three priority species currently lack a separate reference pool for few-shot testing. Keep entire encounters together after owner review.
- Existing labels resolve through the [pilot mapping](../../tools/ai/evaluation_species.csv) and current catalogue. The owner corrected the Banded Kingfisher folder. Verify the suggested Yellow-browed Warbler (one test image), the proposed Slender-billed Gull spelling (`sleder-billed gull`, four library photos), screenshot origins, permissions and encounter groups. Labels lack independent second review. Training overlap is unknown.

## Candidate checks and scoring

Catalogue 0.2.2, eBird/Clements v2026. The current release, region hash, staged catalogue, package metadata, all 711 scientific-name/UUID mappings, per-row hashes and unit norms passed validation. The same 623 verified recorded candidates were filtered before ranking. All three targets are matched, recorded and default eligible.

| Species | Scientific name | eBird | Permanent UUID | Matrix row (zero-based) |
| --- | --- | --- | --- | ---: |
| Banded Kingfisher | *Lacedo pulchella* | bankin1 | `8bd542ab-5591-4641-bacf-f5c157a8bd45` | 388 |
| Black-backed Dwarf-Kingfisher | *Ceyx erithaca* | bkbkin1 | `dac458cd-899d-4228-980e-b8740ca49966` | 604 |
| Blue Pitta | *Hydrornis cyaneus* | blupit1 | `d7261a84-0c54-4e87-aabf-501f90ff3c09` | 592 |

Each encoder received the same orientation-corrected RGB tensor after OpenCLIP bicubic short-edge resize, 224-square center crop and channel normalization. No manual crop. The visual encoder projects the image to 768 values and normalizes the vector to unit length. Each existing text vector pools 81 normalized scientific-name prompts, then normalizes their mean. Their dot product is cosine similarity. We accumulated FP32 vector products in double precision and sorted descending, retaining UUID row order on ties. Scores and first-minus-second margins do not estimate probabilities.

## Results

The historical 111 exclude one tentative label and five potential-only Rufous-tailed Robins. All 117 were processed. The 111 represent 29 species. The seven test-only images are a subset, not an additional cohort or a representative independent test. The earlier pilot used only 31 candidates. Its accuracy cannot measure regression against this 623-way task. The 51 exploratory cases include 18 screenshots and one separate 8256 × 5504 embedded camera JPEG from a Nikon NEF. The remaining 32 are JPEG files. No raw development was performed.

Hits are file counts. MRR averages reciprocal full-set rank. Family compares the catalogue families of expected and first-ranked species. Cross-family counts are family misses.

| Cohort | Format | n | Top 1 | Top 3 | Top 5 | MRR | Family | Cross-family |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical eligible | PyTorch FP32 | 111 | 70 (63.1%) | 94 (84.7%) | 100 (90.1%) | 0.743 | 99 (89.2%) | 12 |
| Historical eligible | ONNX FP32 | 111 | 70 (63.1%) | 94 (84.7%) | 100 (90.1%) | 0.743 | 99 (89.2%) | 12 |
| Historical eligible | ONNX INT8 | 111 | 71 (64.0%) | 95 (85.6%) | 100 (90.1%) | 0.749 | 99 (89.2%) | 12 |
| Test-only subset | PyTorch FP32 | 7 | 1 (14.3%) | 6 (85.7%) | 7 (100.0%) | 0.512 | 7 (100.0%) | 0 |
| Test-only subset | ONNX FP32 | 7 | 1 (14.3%) | 6 (85.7%) | 7 (100.0%) | 0.512 | 7 (100.0%) | 0 |
| Test-only subset | ONNX INT8 | 7 | 1 (14.3%) | 7 (100.0%) | 7 (100.0%) | 0.524 | 7 (100.0%) | 0 |
| Exploratory | PyTorch FP32 | 51 | 22 (43.1%) | 38 (74.5%) | 43 (84.3%) | 0.608 | 41 (80.4%) | 10 |
| Exploratory | ONNX FP32 | 51 | 22 (43.1%) | 38 (74.5%) | 43 (84.3%) | 0.608 | 41 (80.4%) | 10 |
| Exploratory | ONNX INT8 | 51 | 21 (41.2%) | 38 (74.5%) | 43 (84.3%) | 0.599 | 41 (80.4%) | 10 |

The tentative Yellow-browed Warbler ranked first in all formats. Including it yields 71/112 FP32 and 72/112 INT8 first hits. Rufous-tailed Robin is owner-classified potential and eBird-listed. Its five photos have no eligible correct rank. Counting these policy misses too gives 71/117 FP32 and 72/117 INT8 under all supplied labels. No misidentifications were removed.

### Reported confusions reproduced

First matching INT8 example in file order for each pair. These reproduce the species confusions, without assuming they are the exact photos from the user reports. Margins use unrounded scores.

| Expected | Rank | Expected cosine | First − second | Family hit | Top five and raw cosines |
| --- | ---: | ---: | ---: | --- | --- |
| Banded Kingfisher | 2 | 0.7227 | 0.0029 | Yes | Stork-billed Kingfisher 0.7255, Banded Kingfisher 0.7227, Black-capped Kingfisher 0.7105, Dusky Broadbill 0.7085, White-throated Rock-Thrush 0.7081 |
| Blue Pitta | 2 | 0.7222 | 0.0070 | Yes | Fairy Pitta 0.7292, Blue Pitta 0.7222, Bar-bellied Pitta 0.7152, Rufous-headed Robin 0.7114, Eared Pitta 0.7110 |
| Black-backed Dwarf-Kingfisher | 4 | 0.7217 | 0.0007 | No | Bar-bellied Pitta 0.7282, Black-capped Kingfisher 0.7275, Blue-rumped Pitta 0.7260, Black-backed Dwarf-Kingfisher 0.7217, Eared Pitta 0.7179 |

### Format differences and timing

Across 168 photos the two FP32 paths agreed on every ordered top five and eligible target rank. Maximum absolute candidate score difference was 0.00000752 or less. INT8 stores weights at reduced precision and dequantizes them for FP32 computation. Relative to ONNX FP32 it changed 32 ordered top fives, including 11 changes in membership. Maximum score difference was 0.005625 or less. Target rank improved six times and worsened nine times. Of the 15 changed target ranks, ten were historical and five exploratory.

Only two winners changed. Chestnut-headed Partridge moved from third to first, replacing Bar-backed Partridge. Black-backed Dwarf-Kingfisher fell from first to second behind Black-capped Kingfisher. The original FP32 first-place margins were about 0.000108 and 0.000222 respectively. Small differences can reorder close scores without implying that either format generalizes better.

Windows, Intel Core i9-14900HX, eight CPU threads, PyTorch 2.14.1+cu130 and native ONNX Runtime 1.32.0. Batch one, one warm-up per format, then one timed encode per standard image (167). Nearest-rank p95. Excludes loading, decoding, preprocessing and ranking from inference times. Loads are single observations in a shared process, including the full OpenCLIP model for PyTorch. The NEF preview was a separate run and ranked first in all formats.

| Format | Load s | Median ms | p95 ms |
| --- | ---: | ---: | ---: |
| PyTorch FP32 | 5.62 | 819.8 | 1157.6 |
| ONNX FP32 | 6.74 | 732.7 | 969.3 |
| ONNX INT8 | 1.45 | 959.2 | 1085.7 |

INT8 was slower than ONNX FP32 at the CPU median. Timing reflects local load, fixed execution order and some concurrent inventory work. These are native measurements, with no browser, GPU or mobile speed claim.

## Interpretation and next experiment

- **Banded Kingfisher** had dispersed errors. Both FP32 and INT8 missed all six JPEGs at rank one but got five of 13 screenshots right. Stork-billed Kingfisher accounted for two first choices. Seven misses crossed families. Different subjects, image framing and repeated encounters could all matter. File type is not an established cause.
- **Black-backed Dwarf-Kingfisher** had a cross-family Bar-bellied Pitta error in FP32 already. A different image switched to Black-capped Kingfisher with INT8.
- **Blue Pitta** ranked within five on every image. Fairy Pitta won 12/22 in all formats. The only two cross-family winners were Siberian Blue Robin and Rufous-headed Robin.
- In the historical group, all six Black-headed Parrotbill images were cross-family misses. Together with three Black-throated Tit misses they account for nine of the 12 family errors. Review encounter clusters before interpreting file counts as separate failures.

**Next experiment, after owner review.** Freeze encounter groups and acquire independent examples of both Blue and Fairy Pitta before assessing a change. First compare the current scientific-name prototype with a single predeclared set of expert-reviewed visual-trait prompts for that pair. Keep the 623 competitors, encoder, photos and preprocessing fixed. Measure paired correct-rank movement, Blue ↔ Fairy confusions in both directions and regressions elsewhere. Reserve disjoint images for any later few-shot experiment. No prompt changes or training were run here.

## Per-species inventory and results

T and R count files in test and reference directories before deduplication. Results use test files where present. A star marks exploratory photo-library cases. Cells give top-1/3/5 hits · MRR · family hits. Both FP32 implementations agree on these metrics.

| Species | T | R | FP32 | INT8 |
| --- | ---: | ---: | --- | --- |
| Annam Prinia | 1 | 1 | 1/1/1 · 1.000 · 1 | 1/1/1 · 1.000 · 1 |
| Asian Green Bee-eater | 4 | 4 | 4/4/4 · 1.000 · 4 | 4/4/4 · 1.000 · 4 |
| Baikal Bush Warbler | 1 | 1 | 1/1/1 · 1.000 · 1 | 1/1/1 · 1.000 · 1 |
| Banded Kingfisher ★ | 0 | 19 | 5/8/11 · 0.412 · 12 | 5/8/11 · 0.414 · 12 |
| Black-backed Dwarf-Kingfisher ★ | 0 | 10 | 9/9/10 · 0.925 · 9 | 8/9/10 · 0.875 · 9 |
| Black-headed Parrotbill | 6 | 6 | 0/0/2 · 0.091 · 0 | 0/0/2 · 0.090 · 0 |
| Black-throated Sunbird | 5 | 5 | 4/5/5 · 0.900 · 5 | 4/5/5 · 0.900 · 5 |
| Black-throated Tit | 6 | 6 | 3/6/6 · 0.750 · 3 | 3/6/6 · 0.750 · 3 |
| Blue Pitta ★ | 0 | 22 | 8/21/22 · 0.633 · 20 | 8/21/22 · 0.633 · 20 |
| Blue-tailed Bee-eater | 5 | 5 | 5/5/5 · 1.000 · 5 | 5/5/5 · 1.000 · 5 |
| Brown Prinia | 1 | 1 | 0/1/1 · 0.333 · 1 | 0/1/1 · 0.333 · 1 |
| Burmese Nuthatch | 4 | 4 | 4/4/4 · 1.000 · 4 | 4/4/4 · 1.000 · 4 |
| Chestnut-headed Partridge | 8 | 8 | 0/5/6 · 0.272 · 7 | 1/5/6 · 0.355 · 7 |
| Collared Falconet | 1 | 1 | 1/1/1 · 1.000 · 1 | 1/1/1 · 1.000 · 1 |
| Collared Owlet | 4 | 4 | 0/0/0 · 0.007 · 4 | 0/0/0 · 0.007 · 4 |
| Common Kingfisher | 3 | 3 | 3/3/3 · 1.000 · 3 | 3/3/3 · 1.000 · 3 |
| Davison's Leaf Warbler | 4 | 0 | 1/4/4 · 0.625 · 4 | 1/4/4 · 0.625 · 4 |
| Eastern Marsh Harrier | 5 | 5 | 1/3/5 · 0.457 · 4 | 1/3/5 · 0.457 · 4 |
| Fairy Pitta | 0 | 12 | Reference only | — |
| Ferruginous Flycatcher | 4 | 4 | 4/4/4 · 1.000 · 4 | 4/4/4 · 1.000 · 4 |
| Golden-fronted Leafbird | 3 | 3 | 3/3/3 · 1.000 · 3 | 3/3/3 · 1.000 · 3 |
| Gray-capped Pygmy Woodpecker | 4 | 4 | 4/4/4 · 1.000 · 4 | 4/4/4 · 1.000 · 4 |
| Green-eared Barbet | 3 | 3 | 3/3/3 · 1.000 · 3 | 3/3/3 · 1.000 · 3 |
| Lesser Shortwing | 2 | 2 | 2/2/2 · 1.000 · 2 | 2/2/2 · 1.000 · 2 |
| Malaysian Plover | 6 | 6 | 2/6/6 · 0.667 · 6 | 2/6/6 · 0.667 · 6 |
| Mountain Fulvetta | 2 | 2 | 2/2/2 · 1.000 · 2 | 2/2/2 · 1.000 · 2 |
| Narcissus Flycatcher | 2 | 2 | 2/2/2 · 1.000 · 2 | 2/2/2 · 1.000 · 2 |
| Orange-headed Thrush | 4 | 4 | 4/4/4 · 1.000 · 4 | 4/4/4 · 1.000 · 4 |
| Red-headed Vulture | 7 | 7 | 7/7/7 · 1.000 · 7 | 7/7/7 · 1.000 · 7 |
| Red-vented Barbet | 2 | 2 | 0/2/2 · 0.500 · 2 | 0/2/2 · 0.500 · 2 |
| Rufous-tailed Robin | 5 | 5 | Outside policy | — |
| Sakhalin Leaf Warbler | 3 | 0 | 0/2/3 · 0.361 · 3 | 0/3/3 · 0.389 · 3 |
| Shikra | 1 | 1 | 0/0/0 · 0.002 · 1 | 0/0/0 · 0.002 · 1 |
| Slender-billed Gull | 0 | 4 | Review | — |
| Yellow-browed Warbler (tentative) | 1 | 1 | 1/1/1 · 1.000 · 1 | 1/1/1 · 1.000 · 1 |
| Yellow-eyed Babbler | 10 | 10 | 9/10/10 · 0.950 · 9 | 9/10/10 · 0.950 · 9 |

## Reproduction and private records

Use the [existing locked Windows environment](../../tools/ai/README.md) and staged 0.2.2 assets. From `tools/ai` use a fresh ignored output directory (archive a prior run first). Start with the same inventory, versions and CPU settings. No network or downloads are needed.

```powershell
$py = '.\.venv\Scripts\python.exe'
foreach ($step in @('a01.py','a01_inventory.py','a01.py --nef','a01_results.py')) {
    $arguments = $step.Split(' ')
    & $py -B -u @arguments
    if ($LASTEXITCODE -ne 0) { throw "Failed $step" }
}
```

[Encoder driver](../../tools/ai/a01.py) · [Split audit](../../tools/ai/a01_inventory.py) · [Scoring](../../tools/ai/a01_results.py). The local `outputs/ai-a01/` contains the proposed manifest, pair flags, run hashes and candidate order, original image vectors and timings per format, separate NEF pass, full-precision results JSON, flat CSV, priority CSV and per-species CSV. Each priority row records source and hash, expected UUID and family, full candidate rank and score, ordered five predictions with raw cosines, margin, top-one family agreement and timing. Keep all of these private.

| Artifact | SHA-256 |
| --- | --- |
| SafeTensors, revision `2957b322090f9cb17ae72c71981c7218a28d81e0` | `b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef` |
| ONNX FP32 | `8e8c781e6be700f945443682ad0499054e4b151653c58bdc3af5650b6020f7a0` |
| Production ONNX INT8 | `e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b` |
| 711 × 768 text | `31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1` |
