# AI-A02.5 — Characteristic representation comparison

**Combined descriptions (V02) gave the most first-place hits at every tested weight.** With a 50% score weight they produced 64/84 correct first choices, compared with 57/84 for the pooled control at the same weight and 42/84 for taxonomy alone. Relative to the pooled control this was eight corrections and one regression. Relative to taxonomy it was 22 corrections and no first-place regressions.

These are exploratory, paired results on the same files. They show that presentation of the same knowledge affected this model's ranking. They cannot establish whether individual facts are correct or which method would generalize best.

## What changed

The [comparison script](../../tools/ai/a02_representations.py) uses the [AI-A02.1 text encoder](AI-A02.1-Characteristic-Embeddings.md) and [AI-A02.4 fixed-slot policy](AI-A02.4-Two-Stage-Reranking.md). The six approved `review-1.json` entries matched the original `traits-2` inputs. No facts were added, removed or rewritten.

Write U(z) = z / ‖z‖₂ and E(s) for a unit-length BioCLIP 2 text embedding. For each nonempty appearance group g, form P(g) = U(mean E(s)) over that group's prompts. Groups are general, male, female and juvenile when supplied. The pooled prototype is U(mean P(g)), giving each nonempty group equal weight. For a normalized cached image x, C is the representation's characteristic score.

| Variant | Text and aggregation | C |
| --- | --- | --- |
| V01 · pooled control | Original individual sentences, saved pooled vector from `traits-2` | x dotted with pooled vector |
| V02 · combined | Concatenate adjacent complete sentences within a group, encode each resulting passage once, then pool as above | x dotted with combined pooled vector |
| V03 · named | Prefix each original sentence with `A photo of {scientificName}. ` and pool as in V01 | x dotted with named pooled vector |
| V04 · separate | Same original sentences and group means as V01. Keep one vector per nonempty group | max over g of x · P(g) |

**Content audit.** The 91 sentences in 17 groups became 28 V02 passages. The packing algorithm preserves source order and starts a new passage before a sentence would exceed the 77-token limit including start and end. Every group reconstructed exactly, and each actual token sequence matched its full encoding through the end token. Two passages used all 77 positions. None was truncated. V02 gives passages equal influence within a group, so its effect includes both context and the change from individual sentence weighting. V03 adds taxonomic information to the text input, without adding appearance facts.

**Retrieval and reranking.** We reused 195 `inventory-2` INT8 image vectors and all 623 original taxonomy embeddings. Ranking by T(i) = x · tᵢ reproduced the baseline. Each photo's ordered top ten matched the saved AI-A02.4 shortlist across all variants. For every covered candidate in that list, compute S(i) = (1 − w)T(i) + wC(i). Sort covered species by descending S, retaining stage-one order on ties. Only their occupied slots can change. All other positions stay fixed. The weights blend scores, not embeddings. There are no activation rules or confidence thresholds.

## Accuracy and regressions

The 84 six-species cases comprise 51 validation, 21 exploratory and 12 reference photos. Eighty targets were retrieved. Four Banded Kingfishers outside the top ten remain misses. Twelve more baseline errors had an uncovered first choice. Hits include every photo in the denominator. Fixed and Lost are changes in first-place correctness against the original taxonomy ranking. B→F is Blue Pitta predicted as Fairy Pitta out of 22, and F→B is the reverse out of 12.

| Representation | Trait weight | Top 1 | Top 3 | Top 5 | Fixed | Lost | B→F | F→B |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Taxonomy | 0% | 42 (50.0%) | 64 (76.2%) | 74 (88.1%) | 0 | 0 | 12 | 0 |
| V01 | 25% | 53 (63.1%) | 70 (83.3%) | 76 (90.5%) | 11 | 0 | 3 | 0 |
| V01 | 50% | 57 (67.9%) | 70 (83.3%) | 76 (90.5%) | 15 | 0 | 0 | 0 |
| V01 | 75% | 48 (57.1%) | 60 (71.4%) | 72 (85.7%) | 19 | 13 | 0 | 0 |
| V02 | 25% | 59 (70.2%) | 72 (85.7%) | 77 (91.7%) | 17 | 0 | 0 | 0 |
| V02 | 50% | 64 (76.2%) | 76 (90.5%) | 79 (94.0%) | 22 | 0 | 0 | 0 |
| V02 | 75% | 59 (70.2%) | 76 (90.5%) | 79 (94.0%) | 23 | 6 | 0 | 5 |
| V03 | 25% | 51 (60.7%) | 72 (85.7%) | 76 (90.5%) | 9 | 0 | 7 | 0 |
| V03 | 50% | 57 (67.9%) | 74 (88.1%) | 78 (92.9%) | 15 | 0 | 4 | 0 |
| V03 | 75% | 58 (69.0%) | 74 (88.1%) | 79 (94.0%) | 16 | 0 | 3 | 0 |
| V04 | 25% | 54 (64.3%) | 69 (82.1%) | 76 (90.5%) | 12 | 0 | 3 | 0 |
| V04 | 50% | 56 (66.7%) | 67 (79.8%) | 75 (89.3%) | 16 | 2 | 0 | 0 |
| V04 | 75% | 48 (57.1%) | 59 (70.2%) | 70 (83.3%) | 18 | 12 | 0 | 2 |

**Remaining 111 photos.** All 12 settings matched taxonomy at 71/111 top-1 (64.0%), 95/111 top-3 (85.6%) and 100/111 top-5 (90.1%). No first-place corrections or regressions occurred. Because each true label lacked characteristic coverage, its position could not change. These files do not establish safety under wider coverage.

### Per-species accuracy

Cells give top-1 / top-3 / top-5 hit counts. Divide each by the sample size in its column heading. For example, V02 at 50% identified 10/19 Banded Kingfishers first (52.6%), 15/19 within three (78.9%) and 15/19 within five (78.9%).

| Variant | Banded Kingfisher (19) | Stork-billed Kingfisher (9) | Black-backed Dwarf-Kingfisher (10) | Bar-bellied Pitta (12) | Blue Pitta (22) | Fairy Pitta (12) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Taxonomy | 5 / 8 / 11 | 9 / 9 / 9 | 8 / 9 / 10 | 0 / 5 / 10 | 8 / 21 / 22 | 12 / 12 / 12 |
| V01 25% | 6 / 11 / 12 | 9 / 9 / 9 | 9 / 10 / 10 | 1 / 7 / 11 | 16 / 21 / 22 | 12 / 12 / 12 |
| V01 50% | 6 / 10 / 12 | 9 / 9 / 9 | 9 / 10 / 10 | 2 / 7 / 11 | 19 / 22 / 22 | 12 / 12 / 12 |
| V01 75% | 3 / 7 / 11 | 9 / 9 / 9 | 9 / 10 / 10 | 5 / 9 / 11 | 20 / 22 / 22 | 2 / 3 / 9 |
| V02 25% | 9 / 13 / 13 | 9 / 9 / 9 | 9 / 10 / 10 | 1 / 6 / 11 | 19 / 22 / 22 | 12 / 12 / 12 |
| V02 50% | 10 / 15 / 15 | 9 / 9 / 9 | 9 / 10 / 10 | 4 / 8 / 11 | 20 / 22 / 22 | 12 / 12 / 12 |
| V02 75% | 10 / 15 / 15 | 8 / 8 / 9 | 9 / 10 / 10 | 5 / 12 / 12 | 20 / 22 / 22 | 7 / 9 / 11 |
| V03 25% | 8 / 13 / 13 | 9 / 9 / 9 | 9 / 10 / 10 | 0 / 7 / 10 | 13 / 21 / 22 | 12 / 12 / 12 |
| V03 50% | 10 / 15 / 15 | 9 / 9 / 9 | 9 / 10 / 10 | 1 / 7 / 10 | 16 / 21 / 22 | 12 / 12 / 12 |
| V03 75% | 10 / 15 / 15 | 9 / 9 / 9 | 9 / 10 / 10 | 1 / 7 / 11 | 17 / 21 / 22 | 12 / 12 / 12 |
| V04 25% | 6 / 11 / 12 | 9 / 9 / 9 | 9 / 10 / 10 | 1 / 6 / 11 | 17 / 21 / 22 | 12 / 12 / 12 |
| V04 50% | 4 / 8 / 11 | 9 / 9 / 9 | 9 / 10 / 10 | 2 / 6 / 11 | 20 / 22 / 22 | 12 / 12 / 12 |
| V04 75% | 3 / 7 / 11 | 9 / 9 / 9 | 9 / 10 / 10 | 4 / 6 / 11 | 20 / 22 / 22 | 3 / 5 / 7 |

### Mean correct-species characteristic similarity

These are unblended cosines, independent of w. The first six columns follow the species order above. All 84 is a photo-weighted mean including four diagnostic scores for targets outside retrieval. Those four scores never enter the reranker. The last column restricts the mean to retrieved targets. V04 uses each image's maximum across supplied groups.

| Variant | Banded | Stork-billed | Dwarf | Bar-bellied | Blue | Fairy | All 84 | Retrieved 80 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| V01 | 0.6378 | 0.6486 | 0.6857 | 0.6934 | 0.6574 | 0.6733 | 0.6628 | 0.6641 |
| V02 | 0.6434 | 0.6134 | 0.6459 | 0.6719 | 0.6414 | 0.6516 | 0.6452 | 0.6455 |
| V03 | 0.7804 | 0.7825 | 0.8063 | 0.7403 | 0.7448 | 0.7640 | 0.7663 | 0.7667 |
| V04 | 0.6389 | 0.6698 | 0.6972 | 0.6860 | 0.6606 | 0.6733 | 0.6665 | 0.6680 |

## Interpretation

- **V02 versus V01.** With equal weights, V02 gained four Banded Kingfishers, three Bar-bellied Pittas and one Blue Pitta relative to V01. It lost one previously correct Bar-bellied Pitta to Blue Pitta, dropping the target to third. Relative to taxonomy, V02 improved 31 target ranks and lowered none. At 75% it lost five Fairy Pittas to Blue Pitta and one Stork-billed Kingfisher relative to taxonomy.
- **Pooled versus separate.** At 25%, 50% and 75%, V04 had 54, 56 and 48 first hits versus V01's 53, 57 and 48. At 50% V04 gained one Blue Pitta but lost two Banded Kingfishers relative to V01. Against taxonomy, all five V04 rank declines at this weight involved Banded Kingfishers. The maximum can favor competing species with more prototypes. Fairy Pitta has one group, so its own similarity stayed constant even when rivals overtook it. A winning prototype does not establish a bird's sex or age.
- **Similarity versus discrimination.** V03 gave the highest mean target cosine but fewer first hits than V02 at every matched weight. Ranking depends on scores relative to competitors. V03 had no top-1 regressions versus taxonomy at any weight, yet still confused three Blue Pittas with Fairy Pittas at 75%. The lower V02 mean did not prevent better ranking.
- **Limitations.** These are repeated comparisons on a small, previously examined sample with suspected encounter clusters and screenshots. The representation and weight with the highest observed accuracy were selected on that same sample. No independent estimate, calibration or production change follows.

## Reproduce

From the repository root in PowerShell, use the existing locked local Python environment, staged taxonomy and model, prior private AI-A02.1 runs and `ai-a02-4/verified/cases.json`. Choose a new run name.

```powershell
Set-Location tools/ai
$py = '.\.venv\Scripts\python.exe'
& $py -B -m unittest discover
& $py -B -u a02_representations.py replay-1
```

Private results for this run are under `tools/ai/outputs/ai-a02-5/run-1/`. The four NPZ archives map UUIDs to prototypes. V04 rows follow the nonempty groups in general, male, female, juvenile order. `audit.json` contains the approved input digest, V02 passages and token counts. `cases.json` records image hashes, target ranks, original and final shortlists, diagnostic cosines and covered scores. `summary.json` groups counts and means by variant, weight, cohort and species.

All 44 AI tests passed, including synthetic packing, maximum aggregation and retrieval exclusion. An independent calculation checked the taxonomy order, fixed positions, characteristic scores, target ranks and reranked orders for all 2,340 cases. All 585 V01 orders matched AI-A02.4.
