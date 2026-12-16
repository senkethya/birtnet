# AI-A06.1 — Characteristic description precision

**Original V02 performed better overall.** On 49 target photos, characteristics alone fell from 36 correct to 22. Equal-weight global scoring and the images-first cascade both fell from 48 to 42. All six hybrid regressions were Banded Kingfishers. No first choice or true-species rank changed on the 111 other photographs.

The [master scorecard](AI-A03.1-One-Shot-Recognition.md#master-research-scorecard) gives both populations separately, all weights, Top-1/3/5 or Top-1/2, mean reciprocal rank (MRR), corrections and regressions. These are paired exploratory observations. The experiment varies several descriptions together and cannot attribute a change to a particular colour word, pattern, proportion or body part.

## Inputs and representation

The approved review file passed catalogue UUID, English and scientific identity, exact field, source, approval, uniqueness and nonempty prompt checks. Replacing the three approved status strings with their former draft values in memory reproduced the original draft digest. No wording changed. This review applies only to the research comparison.

| Species | UUID | Scientific name |
|---|---|---|
| Black-backed Dwarf-Kingfisher | dac458cd-899d-4228-980e-b8740ca49966 | *Ceyx erithaca* |
| Banded Kingfisher | 8bd542ab-5591-4641-bacf-f5c157a8bd45 | *Lacedo pulchella* |
| Stork-billed Kingfisher | bdf83bd2-f475-46a3-90f0-49913aeb93dd | *Pelargopsis capensis* |

The original review SHA-256 is `7c59ca352527ae37a2214df01f6540e1af4ca5ccd9101ea8064fb8215a707057`. The owner-approved update is `1fc2aea4f3773ef9be49911d221d7302cb425c96b3cc8bb0544125c1283d58b2`. The existing offline FP32 BioCLIP 2 encoder processed only the three replacements. Blue, Bar-bellied and Fairy Pitta retained their original V02 arrays byte for byte.

[Existing V02](AI-A02.5-Characteristic-Representations.md) joins consecutive whole sentences with spaces within each appearance group. It starts another prompt when the next sentence would exceed context. Each text vector is normalized. Average and normalize within each nonempty group, then average and normalize across groups. Each group contributes equally regardless of sentence count. No additional weighting or appearance selection was introduced.

### Token audit

Lengths include both special tokens. The tokenizer limit is 77. The audit verified every token sequence through the final end token and reconstructed the original text within each group.

| Species | Original prompt lengths | Refined sentences → prompts | General | Male | Female | Juvenile |
|---|---|---|---|---|---|---|
| Black-backed | 77, 51, 42 | 16 → 4 | 68, 71, 46 | — | — | 36 |
| Banded | 71, 59, 21, 62, 19, 41 | 26 → 6 | 67 | 74, 61 | 64, 75 | 54 |
| Stork-billed | 72, 55, 41 | 16 → 5 | 64, 76, 54 | — | 18 | 33 |

The 58 supplied sentences produced 15 prompts compared with 12 original prompts. The two general groups with three prompts each and the Banded male and female groups required splitting. No individual sentence was split or truncated.

## Comparison design

- All replays reuse the pinned AI-A04.2 populations, cached normalized image embeddings, original 623 taxonomy scores B, 30 frozen references and five-shot maximum R.
- Independent C ranks the six covered species by query dot product with their unit characteristic vectors. This provides a direct description diagnostic. The other 111 photos have no true C vector, so neither independent accuracy nor correct-versus-rival separation is defined for them.
- The four weights follow the historical V02 Top-10 fixed-position experiment. Sort covered candidates within their occupied slots by (1 − w)B + wC. Even at 100%, uncovered slots and the taxonomy tail stay fixed. This explains why independent C and 100% can disagree.
- P02 uses the original Top 20 and equal available weights for B, C and R. C03 keeps five after averaging B and R, then two after averaging all available channels. Stage two stayed identical in every pair. Eliminated truths score zero reciprocal rank. MRR averages reciprocal ranks across all queries. Original taxonomy order breaks ties.

## A · Target-species results

Top-1 hits, original → refined. Divide by n for accuracy. Both hybrid methods fell from 98.0% to 85.7%. Independent C fell from 73.5% to 44.9%. Of the four weights, 25% improved Top-5 by one while reducing Top-1 by three. None improved Top-1 overall.

| Species | n | Independent C | 25% | 50% | 75% | 100% | P02 | C03 |
|---|---|---|---|---|---|---|---|---|
| Black-backed Dwarf-Kingfisher | 5 | 3→0 | 4→4 | 4→1 | 4→1 | 4→1 | 5→5 | 5→5 |
| Banded Kingfisher | 14 | 14→0 | 9→6 | 10→5 | 10→3 | 10→2 | 13→7 | 13→7 |
| Stork-billed Kingfisher | 4 | 0→3 | 4→4 | 4→4 | 3→4 | 2→3 | 4→4 | 4→4 |
| Blue Pitta | 15 | 15→15 | 13→13 | 14→14 | 14→14 | 14→14 | 15→15 | 15→15 |
| Bar-bellied Pitta | 7 | 4→4 | 0→0 | 2→2 | 3→3 | 2→2 | 7→7 | 7→7 |
| Fairy Pitta | 4 | 0→0 | 4→4 | 4→4 | 3→3 | 0→0 | 4→4 | 4→4 |

For each photo the rival is the strongest of the other five characteristic cosines. Margin = correct − rival. Positive values favor the truth. These are means of paired cosines, independent of retrieval and without calibration.

| Species | True C | Strongest competing C | Margin |
|---|---|---|---|
| all | 0.64755 → 0.61247 | 0.63846 → 0.61470 | 0.00910 → -0.00223 |
| Black-backed Dwarf-Kingfisher | 0.63797 → 0.53407 | 0.63382 → 0.56869 | 0.00415 → -0.03462 |
| Banded Kingfisher | 0.64530 → 0.56632 | 0.62273 → 0.58344 | 0.02257 → -0.01712 |
| Stork-billed Kingfisher | 0.61838 → 0.59495 | 0.65223 → 0.58019 | -0.03385 → 0.01476 |
| Blue Pitta | 0.64545 → 0.64545 | 0.62712 → 0.62712 | 0.01832 → 0.01832 |
| Bar-bellied Pitta | 0.67177 → 0.67177 | 0.66795 → 0.66795 | 0.00382 → 0.00382 |
| Fairy Pitta | 0.66211 → 0.66211 | 0.67642 → 0.67642 | -0.01430 → -0.01430 |

### Confusions

- On five Black-backed photos the mean Black-backed minus Stork-billed cosine changed from +.05125 to −.03452. Black-backed won that pair 5/5 before and 0/5 after. Four refined C winners were Stork-billed and one was Blue Pitta. On four Stork-billed photos the reverse margin improved from −.00499 to +.08651, winning 1/4 then 4/4 pairwise. The full six-way winners improved from zero to three. Both hybrids still identified all nine photos correctly.
- On 14 Banded queries, Banded minus Stork-billed moved from +.03742 to −.01712. All 14 independent winners switched from Banded to Stork-billed. On Stork-billed queries the reverse comparison changed from zero wins to four. Even Stork-billed's mean true cosine fell. Its improvement came from larger decreases among competitors.
- Banded male and female text each formed two prompts. No verified sex assignments for the 14 query images were present in the frozen split or review. A male/female accuracy breakdown would require those labels. No sex was inferred from a prediction, filename or description.

### Banded #28

| Characteristic | Original | Refined |
|---|---:|---:|
| Banded | .65128 | .57837 |
| Black-backed | .64604 | .52451 |
| Stork-billed | .61521 | .59712 |
| Blue Pitta | .58674 | .58674 |

The strongest rival changed from Black-backed to Stork-billed. The margin moved from +.00524 to −.01875, moving Banded from first to third independently. Its fixed-slot ranks at 25/50/75/100% changed from 3/2/2/2 to 2/3/3/3. P02 and C03 kept Banded second. The P02 winner changed from Black-backed (.75419) to uncovered Eared Pitta (.73386). Banded's combined score fell from .74391 to .71961 despite stronger separation from Black-backed.

### Changed first choices

Independent C corrected Stork-billed #30, #31 and #36, losing Black-backed #2–4 and Banded #15–28. All four fixed-weight gains and losses are listed by query index in the private summary. P02 and C03 corrected no previously wrong first choice. Both lost the following six previously correct Banded identifications. The dash indicates elimination from the final two.

| Index | Refined winner | P02 true rank | C03 true rank |
|---|---|---|---|
| 16 | Eared Pitta | 4 | 2 |
| 19 | Stork-billed Kingfisher | 3 | — |
| 20 | Eared Pitta | 3 | — |
| 22 | Black-and-red Broadbill | 6 | — |
| 25 | Blue-rumped Pitta | 4 | — |
| 27 | Dusky Broadbill | 2 | 2 |

## B · Non-target results

All 29 species retained their true ranks and first choices across versions. Fixed weights and P02 yielded 71/111 (64.0%) Top-1. C03 had the same Top-1 and retained 87 truths in two slots. The maximum characteristic cosine among the six averaged .56734 → .55944. Lower positions changed on three shortlists per fixed weight and eight under P02. No C03 final list changed. Only 26 queries exposed covered candidates at Top 20. This is limited evidence about bias outside the six.

| Species | n | Fixed and P02 Top-1/3/5, both versions | C03 Top-1/2, both versions |
|---|---|---|---|
| Annam Prinia | 1 | 1/1/1 | 1/1 |
| Asian Green Bee-eater | 4 | 4/4/4 | 4/4 |
| Baikal Bush Warbler | 1 | 1/1/1 | 1/1 |
| Black-headed Parrotbill | 6 | 0/0/2 | 0/0 |
| Black-throated Sunbird | 5 | 4/5/5 | 4/5 |
| Black-throated Tit | 6 | 3/6/6 | 3/6 |
| Blue-tailed Bee-eater | 5 | 5/5/5 | 5/5 |
| Brown Prinia | 1 | 0/1/1 | 0/0 |
| Chestnut-headed Partridge | 8 | 1/5/6 | 1/1 |
| Collared Falconet | 1 | 1/1/1 | 1/1 |
| Collared Owlet | 4 | 0/0/0 | 0/0 |
| Common Kingfisher | 3 | 3/3/3 | 3/3 |
| Davison's Leaf Warbler | 4 | 1/4/4 | 1/4 |
| Eastern Marsh Harrier | 5 | 1/3/5 | 1/2 |
| Ferruginous Flycatcher | 4 | 4/4/4 | 4/4 |
| Golden-fronted Leafbird | 3 | 3/3/3 | 3/3 |
| Gray-capped Pygmy Woodpecker | 4 | 4/4/4 | 4/4 |
| Green-eared Barbet | 3 | 3/3/3 | 3/3 |
| Lesser Shortwing | 2 | 2/2/2 | 2/2 |
| Malaysian Plover | 6 | 2/6/6 | 2/6 |
| Mountain Fulvetta | 2 | 2/2/2 | 2/2 |
| Narcissus Flycatcher | 2 | 2/2/2 | 2/2 |
| Burmese Nuthatch | 4 | 4/4/4 | 4/4 |
| Orange-headed Thrush | 4 | 4/4/4 | 4/4 |
| Red-headed Vulture | 7 | 7/7/7 | 7/7 |
| Red-vented Barbet | 2 | 0/2/2 | 0/2 |
| Sakhalin Leaf Warbler | 3 | 0/3/3 | 0/1 |
| Shikra | 1 | 0/0/0 | 0/0 |
| Yellow-eyed Babbler | 10 | 9/10/10 | 9/10 |

## Source overlap and limitations

The frozen reference and query populations have 190 distinct file hashes. For the description sources, 12 cited WebP stems matched original photos of the same species. All 12 local JPEG/PNG originals matched their frozen SHA-256 values. The cited WebPs were unavailable alongside those originals or in the two bird photo directories, and the review supplies no WebP hashes. Thus there are **12 suspected source overlaps and zero independently checksum-confirmed WebP matches**.

| Species | Suspected reference indices | Suspected query indices |
|---|---|---|
| Black-backed | 6, 8, 9 | — |
| Banded | 13 | 16, 18, 19 |
| Stork-billed | 34, 35 | 30, 31, 36 |

All three direct C corrections were among those suspected query overlaps. Two hybrid regressions also overlap (#16 and #19). All photos remained in their original populations. Possible shared encounters, different source formats, uneven sample sizes and repeated evaluation limit generalization. Keep Original V02 as the comparison default. These results describe this specific wording and grouping under the existing encoder.

## Reproduction and inspection

Run from the repository root with the existing model, Python environment, private research inputs and AI-A04.3 run-2. The local Research UI uses run-1 and parity tests use its replay-2. On a fresh setup, create them once. Use fresh names for repeats because existing outputs are protected.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/a06_encode.py run-1
tools/ai/.venv/Scripts/python.exe -B tools/ai/a06_precision.py run-1 replay-2
tools/ai/.venv/Scripts/python.exe -B -m unittest discover -s tools/ai
npm run lint
npm test -- --no-file-parallelism
npm run build
node scripts/check-research.mjs
node scripts/check-browser.mjs --built (Import-Csv tools/ai/outputs/ai-a03-1/split.csv)[38].path
npm run dev -- --host 127.0.0.1
```

In the local [Research workspace](AI-A03.1.1-Research-UI.md), identify once and switch **Characteristic dataset** between **Original V02** and **Refined Kingfishers V1**. Inspect a candidate and expand Characteristics to read the selected text. The refined overlay is loaded on demand, validated and cached in memory. Every method uses the same selected profiles. Existing references and query embeddings are reused. JSON exports include the dataset version, NPZ checksum, review checksum and browser package digest in `characteristics`.

### Private artifacts

Files under `tools/ai/outputs/ai-a06-1/run-1/` are ignored. No original bundle was overwritten.

| File | Bytes | Contents |
|---|---:|---|
| V02.npz | 38,710 | Six UUID-keyed 768-dimensional arrays including untouched pittas |
| private/kingfishers.json | 17,628 | Three Float32 vectors, packed descriptions and input identity |
| audit.json | 8,808 | Prompt lengths, exact text and source checks |
| replay-2/cases.json | 3,533,272 | Paired rankings, scores, rivals, margins and cascade stages |
| replay-2/summary.json | 93,630 | Population and per-species hits, MRR, paired changes |
| replay-2/private/queries.json | 667,363 | Local TypeScript parity fixtures |

Two independent encoding runs reproduced the refined NPZ SHA-256 `2f691108df8d3117390c055fecc4431665645ec3f8947ba3d96a75ac7be66196` and browser package `c6b9bd2f3c42498a5a6a54f6563fe267b531a527a13c25f0b5c7d939c19bc733`. Both final replays produced case digest `7b15aeec8b3a4efac07405833bce5eb446a58e938f743bdff45a049480beaa64`.

### Verification

- All 65 Python and 66 application tests passed. The original 25/50/75% orders matched AI-A02.5, P02 matched AI-A04.2 and C03 matched AI-A04.3. Python and TypeScript agreed on 160 photos × two datasets × seven methods, including original and refined cosine checks to 12 decimal places.
- Chrome 159 checked switching in characteristic, hybrid and cascade modes, inspected updated text and exported checksums. One inference served all setting changes. Built Identify returned five matches with one model download and no unexpected requests. WASM initialization took 2.12 s and inference 1.99 s on the test photo.
- Lint, type checking, production build and research asset exclusion checks passed. No production scoring, catalogue or AI assets changed.
