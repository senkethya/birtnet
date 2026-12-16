# AI-A02.4 — Two-stage characteristic reranking

**Top 10 with equal weights had the most first-place hits in this replay.** On 84 photos of six species, top-1 rose from 42 to 57. Fifteen wrong first choices became correct and no correct first choice was lost. Eleven corrections were Blue Pittas. On the other 111 photos the correct species could never change position under this policy.

This is an exploratory comparison of 18 settings on the same images. The best observed setting needs independent validation. It is not a production recommendation.

## Inputs and policy

The [research script](../../tools/ai/a02_rerank.py) reuses the [AI-A02.1 workflow](AI-A02.1-Characteristic-Embeddings.md). It checks the inventory, model signature, text package and candidate identities against the saved runs. The six approved entries in `review-1.json` match `traits-2` exactly. Each has one pooled, characteristic-only vector. No text or image was re-encoded.

1. For each cached INT8 image vector x from `inventory-2`, compute T(i) = x · tᵢ for every one of the 623 original eligible taxonomy vectors. All vectors have unit length. Accumulate in double precision and sort descending, retaining the original UUID order for ties. The first K positions define the shortlist for K = 5, 10, 20. All 195 expected ranks, ordered top fives and corresponding cosine scores matched `control-4` within 10⁻¹² for scores.
2. Only for covered species in the shortlist, compute C(i) = x · cᵢ. Sort these species by S(i) = (1 − w)T(i) + wC(i), descending with stage-one order breaking ties. Put them back into their original set of occupied positions. If only positions 2 and 5 are covered, only those two species may swap. Every other position, including the entire tail, stays fixed.
3. Weight zero reproduces taxonomy. Weight one uses only characteristics **within covered slots**. Intermediate weights mix raw scores directly. No embedding replacement, rescaling across species, thresholds or confidence interpretation. Candidate eligibility and stage-one ranking never depend on characteristic availability.

The six-species cohort combines 51 validation, 21 exploratory and 12 reference photographs. The remaining 111 are the eligible historical evaluation cases. These are file counts. Reference use, possible bursts, screenshots and duplicate overlap described in [AI-A01](AI-A01-Baseline-Evaluation.md) limit independence. Metrics include retrieval misses in the denominator.

## Retrieval and coverage

Retrieval is the fraction with the correct species in the original top K. “No pair” counts shortlists with fewer than two covered candidates, including already-correct cases. “Blocked” counts **incorrect first choices with the target retrieved** where the target or current winner lacked coverage, making a top-1 correction impossible. These columns can overlap. Absence and blocked errors are disjoint.

| Cohort | K | Retrieved | Absent | No pair | Blocked |
| --- | ---: | ---: | ---: | ---: | ---: |
| Six (84) | 5 | 74 (88.1%) | 10 | 13 | 9 |
| Six (84) | 10 | 80 (95.2%) | 4 | 3 | 12 |
| Six (84) | 20 | 83 (98.8%) | 1 | 1 | 14 |
| Other (111) | 5 | 100 (90.1%) | 11 | 111 | 29 |
| Other (111) | 10 | 102 (91.9%) | 9 | 107 | 31 |
| Other (111) | 20 | 103 (92.8%) | 8 | 99 | 32 |

- For the six species, K=5 missed eight Banded Kingfishers and two Bar-bellied Pittas. K=10 missed four Banded Kingfishers and K=20 missed one. At K=10, of 42 original errors, four were absent, 12 had an uncovered winner, and 26 could potentially be corrected. Equal weights corrected 15 of those 26.
- For other species, K=5 missed four Black-headed Parrotbills, four Collared Owlets, two Chestnut-headed Partridges and one Shikra. At K=10 both partridges were retrieved. At K=20 one more parrotbill was retrieved. Every remaining wrong first choice with a retrieved target was blocked. Greater retrieval can increase the blocked count because a former miss becomes a retrieved but immovable target.

## Final results

Six experimental species, n = 84. Top columns give hits and accuracy. Fixed and lost count changes in first-choice correctness against taxonomy. B→F counts Blue Pittas classified as Fairy Pitta (22 photos). F→B counts the reverse (12 photos).

| K | Trait weight | Top 1 | Top 3 | Top 5 | Fixed | Lost | B→F | F→B |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 5 | 0% | 42 (50.0%) | 64 (76.2%) | 74 (88.1%) | 0 | 0 | 12 | 0 |
| 5 | 10% | 47 (56.0%) | 67 (79.8%) | 74 (88.1%) | 5 | 0 | 8 | 0 |
| 5 | 25% | 52 (61.9%) | 69 (82.1%) | 74 (88.1%) | 10 | 0 | 3 | 0 |
| 5 | 50% | 56 (66.7%) | 70 (83.3%) | 74 (88.1%) | 14 | 0 | 0 | 0 |
| 5 | 75% | 48 (57.1%) | 63 (75.0%) | 74 (88.1%) | 18 | 12 | 0 | 0 |
| 5 | 100% | 47 (56.0%) | 62 (73.8%) | 74 (88.1%) | 20 | 15 | 0 | 0 |
| 10 | 0% | 42 (50.0%) | 64 (76.2%) | 74 (88.1%) | 0 | 0 | 12 | 0 |
| 10 | 10% | 47 (56.0%) | 68 (81.0%) | 75 (89.3%) | 5 | 0 | 8 | 0 |
| 10 | 25% | 53 (63.1%) | 70 (83.3%) | 76 (90.5%) | 11 | 0 | 3 | 0 |
| 10 | 50% | 57 (67.9%) | 70 (83.3%) | 76 (90.5%) | 15 | 0 | 0 | 0 |
| 10 | 75% | 48 (57.1%) | 60 (71.4%) | 72 (85.7%) | 19 | 13 | 0 | 0 |
| 10 | 100% | 44 (52.4%) | 57 (67.9%) | 63 (75.0%) | 20 | 18 | 0 | 3 |
| 20 | 0% | 42 (50.0%) | 64 (76.2%) | 74 (88.1%) | 0 | 0 | 12 | 0 |
| 20 | 10% | 47 (56.0%) | 68 (81.0%) | 75 (89.3%) | 5 | 0 | 8 | 0 |
| 20 | 25% | 53 (63.1%) | 70 (83.3%) | 77 (91.7%) | 11 | 0 | 3 | 0 |
| 20 | 50% | 56 (66.7%) | 69 (82.1%) | 76 (90.5%) | 15 | 1 | 0 | 0 |
| 20 | 75% | 46 (54.8%) | 55 (65.5%) | 70 (83.3%) | 19 | 15 | 0 | 0 |
| 20 | 100% | 40 (47.6%) | 51 (60.7%) | 59 (70.2%) | 20 | 22 | 0 | 3 |

**Remaining photographs, n = 111.** All 18 settings gave top-1 **71/111 (64.0%)**, top-3 **95/111 (85.6%)** and top-5 **100/111 (90.1%)**, with zero corrections and zero losses. Each true label was uncovered. Some lower-ranked covered alternatives exchanged positions, but neither the correct rank nor the winner changed. This cannot demonstrate safety under broader coverage.

## Which predictions changed?

At K=10 and w=0.50, the six rows below give first-choice hits and final top-3 and top-5 hits.

| Expected species | Photos | Baseline top 1 | Final top 1 | Final top 3 | Final top 5 | Corrected from |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Banded Kingfisher | 19 | 5 | 6 | 10 | 12 | Blue Pitta ×1 |
| Stork-billed Kingfisher | 9 | 9 | 9 | 9 | 9 | — |
| Black-backed Dwarf-Kingfisher | 10 | 8 | 9 | 10 | 10 | Bar-bellied Pitta ×1 |
| Bar-bellied Pitta | 12 | 0 | 2 | 7 | 11 | Fairy Pitta ×2 |
| Blue Pitta | 22 | 8 | 19 | 22 | 22 | Fairy Pitta ×11 |
| Fairy Pitta | 12 | 12 | 12 | 12 | 12 | — |

- Of 12 Blue → Fairy errors, 11 became Blue and one became Bar-bellied. The two other Blue misses stayed Siberian Blue Robin and Rufous-headed Robin. Both were fixed winners without traits. All 12 Fairy Pittas stayed correct.
- Zero direct confusion can hide serious losses. At 75% traits, both directional counts were zero, yet only 2/12 Fairy Pittas were correct for each K. At 100% and K=10 or 20, none were correct and three were labeled Blue.
- K=20 with equal weights lost one previously correct Banded Kingfisher to Black-backed Dwarf-Kingfisher. Both Banded → Stork-billed errors persisted at K=10 with equal weights. K=20 with 25% traits gave the most top-five hits (77/84). K=5 cannot change top-five membership by construction.

## Do the approved descriptions add classification evidence?

**Yes on this sample, with substantial variation by species.** The experiment applied each nonzero weight to every covered candidate in every shortlist. No score threshold, selective activation, species-specific rule, fallback or description change was used. A check of all 3,510 saved comparisons matched the unconditional fixed-slot calculation and the six inputs matched `review-1.json`.

To examine the evidence directly, count one comparison for each photo and each other covered candidate in its shortlist when the true species is also covered and retrieved. A win means the true species ranks above that rival. This diagnostic uses the saved orders only and never affects reranking. Multiple comparisons from one photo are correlated. Larger shortlists change the rivals, so compare columns within a row.

| K | Comparisons | Taxonomy wins | Characteristics-only wins | Equal-weight wins |
| ---: | ---: | ---: | ---: | ---: |
| 5 | 97 | 64 | 77 | 85 |
| 10 | 160 | 116 | 117 | 140 |
| 20 | 212 | 161 | 150 | 185 |

At K=10, characteristics alone reversed 36 incorrect pair orders but also spoiled 35 correct ones. For Blue Pitta the correct species beat 42/44 rivals using characteristics versus 30/44 using taxonomy. For Fairy Pitta it beat 0/23 versus 23/23. With characteristics alone, nine Fairy Pittas became Bar-bellied and three became Blue. These opposing results explain why both directions and all errors matter.

At K=10 with equal weights, the true species rose on 23/84 photos, stayed at the same rank on 59 and fell on two. Both declines were Banded Kingfishers, from third to fourth and fourth to sixth. Thus one top-three hit and one top-five hit were lost even though no first-place hit was lost. This comparison suggests complementary evidence on these files. It does not establish a general benefit on independent encounters.

## Reproduce locally

Use the existing locked environment, staged model and taxonomy package, and original private AI-A02.1 inputs. From the repository root in PowerShell, choose a fresh output name.

```powershell
Set-Location tools/ai
$py = '.\.venv\Scripts\python.exe'
& $py -B -m unittest discover
& $py -B -u a02_rerank.py replay-1
```

The script reads `outputs/ai-a02-1/{inventory-2,control-4,traits-2}` and `review-1.json` from that same parent. It refuses to replace an existing run. Under ignored `outputs/ai-a02-4/<run>/`, `summary.json` contains 36 cohort rows. `cases.json` contains the UUID name map and 3,510 comparisons with photo hash, split, expected species, stage-one and final ranks, both shortlist orders and component cosines. Join photo hashes to the private inventory for case review. A missing target has rank above K. For retrieved errors inspect the initial winner and expected UUID against the traits keys.

All 41 AI tests passed. Independent recalculation checked all 3,510 shortlists, raw scores, covered ordering, fixed positions and target ranks. The second run produced byte-identical case and summary files. All 45 checked prior research and production asset files retained their original hashes. No new dependencies or application changes.
