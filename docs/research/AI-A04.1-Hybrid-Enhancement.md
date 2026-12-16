# AI-A04.1 — Hybrid characteristic and reference image enhancement

**Hybrid scoring matched five-shot maximum on 20 of 26 settings.** It recovered no additional first choices. The most favorable change was Banded Kingfisher #28 moving from third to second under H02-75-25. This raised mean reciprocal rank (MRR) from 0.8926 to 0.8960. Its first slot is unavailable to enhancement.

Across all 882 paired comparisons, matching the final weights eliminated every ranking difference between sequential and joint scoring. The largest score discrepancy was 2.22 × 10⁻¹⁶. The evidence supports a weight effect. There was no separate sequencing advantage under these linear rules.

## Population and policy

The [master scorecard](AI-A03.1-One-Shot-Recognition.md) retains the historical populations. This replay uses the same 49 photo hashes, six species and [nested reference sets](AI-A03.3-Five-Shot-Recognition.md). It reuses approved V02 combined text and the largest of five image cosines. The same frozen 623 taxonomy candidates are scored first. The top ten stay intact through both layers. Only covered UUIDs can exchange their original slots. Both sorts start from taxonomy order for ties. The intermediate ranking is observable, with scores passed by UUID. The tail stays fixed.

**Why 40/49 is the ceiling.** Banded #24 ranks 14th. Eight other queries have an uncovered winner. Black-capped Kingfisher blocks #0, White-throated Rock-Thrush #15, Eared Pitta #20 and #28, Rufous-headed Robin #51, Green Cochoa #65 and Blue-winged Pitta #66 and #71. All nine remain in every denominator. A locked candidate can outrank a higher blended score.

## Effective weights

B is taxonomy cosine, C is V02 characteristic cosine and R is the five-shot maximum cosine. Let c and r be the two configured fractions.

| Architecture | First score | Final score | Effective weights B, C, R |
|---|---|---|---|
| H01 characteristics first | T = (1−c)B + cC | (1−r)T + rR | (1−c)(1−r), c(1−r), r |
| H02 images first | T = (1−r)B + rR | (1−c)T + cC | (1−r)(1−c), c, r(1−c) |
| H03 joint | — | bB + cC + rR | b, c, r with sum 1 |

The second blend scales down the entire first score. Two half-weight layers give the last evidence half the final weight and the other inputs a quarter each. H01-50-50 therefore matches J03 and H02-50-50 matches J02. Changing candidate membership between layers or applying a nonlinear transformation to the first score could break this equivalence. Neither operation is used here.

```python
c, r = 0.50, 0.25
first = (1 - c) * B + c * C
sequential = (1 - r) * first + r * R
joint = (1 - c) * (1 - r) * B + c * (1 - r) * C + r * R
assert abs(sequential - joint) <= 1e-12
```

## Paired results

H suffixes show configured **C then R** percentages even in H02. Each sequential row also gives its joint control weights in percent. J04 uses exactly 1/3 per input. Stage 1 counts correct first choices after the first enhancement. Fixed and lost compare final first choices against taxonomy. The last column identifies losses against five-shot maximum at 75%. No hybrid gained a first choice against that comparator. The matched controls have the same final metrics and are excluded from the 26-setting totals.

| Setting | Effective B / C / R (%) | Stage 1 | Top-1 | Top-3 | Top-5 | MRR | Fixed | Lost | Lost vs five |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| Taxonomy | — | — | 42.9% | 75.5% | 91.8% | 0.6209 | 0 | 0 | — |
| Text V02 50% | — | — | 77.6% | 93.9% | 98.0% | 0.8600 | 17 | 0 | — |
| One 75% | — | — | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | — |
| Three max 75% | — | — | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | — |
| Five max 75% | — | — | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | — |
| H01-25-25 | 56.25 / 18.75 / 25 | 34 | 77.6% | 93.9% | 98.0% | 0.8610 | 17 | 0 | 68, 70 |
| H01-25-50 | 37.5 / 12.5 / 50 | 34 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-25-75 | 18.75 / 6.25 / 75 | 34 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-50-25 | 37.5 / 37.5 / 25 | 38 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-50-50 | 25 / 25 / 50 | 38 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-50-75 | 12.5 / 12.5 / 75 | 38 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-75-25 | 18.75 / 56.25 / 25 | 37 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-75-50 | 12.5 / 37.5 / 50 | 37 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H01-75-75 | 6.25 / 18.75 / 75 | 37 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H02-25-25 | 56.25 / 25 / 18.75 | 36 | 77.6% | 93.9% | 98.0% | 0.8610 | 17 | 0 | 68, 70 |
| H02-25-50 | 37.5 / 25 / 37.5 | 38 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H02-25-75 | 18.75 / 25 / 56.25 | 40 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H02-50-25 | 37.5 / 50 / 12.5 | 36 | 79.6% | 95.9% | 98.0% | 0.8763 | 18 | 0 | 68 |
| H02-50-50 | 25 / 50 / 25 | 38 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H02-50-75 | 12.5 / 50 / 37.5 | 40 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H02-75-25 | 18.75 / 75 / 6.25 | 36 | 81.6% | 98.0% | 98.0% | 0.8960 | 19 | 0 | None |
| H02-75-50 | 12.5 / 75 / 12.5 | 38 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| H02-75-75 | 6.25 / 75 / 18.75 | 40 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| J01 | 50 / 25 / 25 | — | 77.6% | 93.9% | 98.0% | 0.8610 | 17 | 0 | 68, 70 |
| J02 | 25 / 50 / 25 | — | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| J03 | 25 / 25 / 50 | — | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| J04 | ⅓ each | — | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| J05 | 20 / 40 / 40 | — | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| J06 | 10 / 45 / 45 | — | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | None |
| J07 | 50 / 10 / 40 | — | 79.6% | 95.9% | 98.0% | 0.8773 | 18 | 0 | 70 |
| J08 | 50 / 40 / 10 | — | 79.6% | 93.9% | 98.0% | 0.8702 | 18 | 0 | 68 |

### Stability and lower ranks

H01 reached the ceiling in 8/9 settings, H02 in 7/9 and the joint grid in 5/8. Twenty settings scored 40, three scored 39 and three scored 38. Only #68 and #70 changed first-choice correctness across the hybrid grid. At 25%, 50% and 75% alone, text scored 34, 38 and 37 while images scored 36, 38 and 40. The hybrid range was narrower on these tested grids, which sample different effective weights. Repeated configurations on the same images cannot establish robustness on independent photos.

No original correct first choice was lost. Neither sequential direction reversed a first-stage correction into an incorrect first choice across its 441 photo-setting pairs. Lower ranks could reverse. H01-50-25 moved #28 from third to second then back to third. H02-75-25 moved it from third through third to second. J08 dropped Bar-bellied #71 from five-shot rank two to five. All hybrids retained 48/49 within five. MRR averages 1 / correct rank over all 49, including the retrieval miss.

### Per-species Top-1 / Top-3 / Top-5 hits

| Setting | Dwarf (5) | Banded (14) | Stork-billed (4) | Blue (15) | Bar-bellied (7) | Fairy (4) |
|---|---|---|---|---|---|---|
| Taxonomy | 4/5/5 | 5/8/11 | 4/4/4 | 4/14/15 | 0/2/6 | 4/4/4 |
| Text V02 50% | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 2/5/7 | 4/4/4 |
| One 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three max 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| Five max 75% | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-25-25 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 2/5/7 | 4/4/4 |
| H01-25-50 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-25-75 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-50-25 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-50-50 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-50-75 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-75-25 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-75-50 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H01-75-75 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-25-25 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 2/5/7 | 4/4/4 |
| H02-25-50 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-25-75 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-50-25 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| H02-50-50 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-50-75 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-75-25 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-75-50 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| H02-75-75 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| J01 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 2/5/7 | 4/4/4 |
| J02 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| J03 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| J04 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| J05 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| J06 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| J07 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| J08 | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 3/5/7 | 4/4/4 |

## What the evidence changed

For each pair below the scores are raw B / C / R. These are uncalibrated similarities. J04 is the equal-weight final score.

| Photo | Correct species | Correct B / C / R | Competitor | Competitor B / C / R | J04 correct / competitor |
|---|---|---|---|---|---|
| #19 | Banded | .722665 / .648064 / .843095 | Stork-billed | .725515 / .615142 / .841513 | .737941 / .727390 |
| #28 | Banded | .724850 / .651280 / .855600 | Black-backed Dwarf | .727092 / .646039 / .889436 | .743910 / .754189 |
| #56 | Blue | .713567 / .663235 / .950772 | Fairy | .729583 / .605105 / .832311 | .775858 / .722333 |
| #68 | Bar-bellied | .718203 / .687017 / .941699 | Fairy | .769193 / .669522 / .881028 | .782306 / .773248 |
| #69 | Bar-bellied | .711329 / .680824 / .949277 | Blue | .711598 / .683549 / .825349 | .780477 / .740165 |
| #70 | Bar-bellied | .686259 / .623322 / .855357 | Fairy | .720580 / .582196 / .836264 | .721646 / .713014 |

- **Banded.** All hybrids kept 10/14. On #19 both signals supported the correction, with the characteristic margin much larger. On #28 C favored Banded but R favored Black-backed Dwarf. With effective weights 18.75 / 75 / 6.25, Banded edged that rival .677844 to .676448. Uncovered Eared Pitta stayed first.
- **Bar-bellied.** On #68 H01-50-25 gave Bar-bellied .762382 versus Fairy .759775 (rank 5 → 5 → 1). H02-50-25 gave .730547 versus .733337 (5 → 5 → 5). The image share halved from 25% to 12.5%. Each direct control reproduced its respective result. On #69 images overcame the text preference for Blue (H01-50-25 moved 4 → 3 → 1). On #70 J07 favored Fairy .753015 to .747604 while the more text-heavy J08 recovered Bar-bellied .677994 to .676795. The weaker blends left #68 or #70 behind Fairy even when both raw enhancement margins favored the target.
- **Blue and Fairy.** Every hybrid preserved the ten Blue → Fairy corrections and all four Fairy first choices. No reverse confusions occurred. Both signals favored Blue on #56, with a larger image margin. The remaining Blue error #51 had an uncovered winner.

The private summary includes target and strongest competing **movable** scores for 47 queries where the truth and at least one covered rival were retrieved. At J04 the means were .76479 and .72357. The full cases file retains raw scores, intermediate scores and every final order, including the two queries without an eligible pair.

## Reproduce and inspect

Use the existing locked environment and staged model, AI-A02.1 inventory-2, AI-A02.5 run-1 V02 vectors, previous frozen manifests and AI-A03.1 through AI-A03.3 run-1 cases. No new embedding package is required. Use PowerShell from the repository root. The first hybrid run on a new checkout should be named run-1 for local parity fixtures. Use a fresh name on later replays.

```powershell
$py = './tools/ai/.venv/Scripts/python.exe'
& $py -B tools/ai/a04.py replay-2
& $py -B -m unittest discover -s tools/ai
npm run lint
npm test
npm run build
node scripts/check-research.mjs
node scripts/check-browser.mjs --built (Import-Csv tools/ai/outputs/ai-a03-1/split.csv)[38].path
npm run dev -- --host 127.0.0.1
```

The existing [research UI](AI-A03.1.1-Research-UI.md) uses the AI-A03.3 package. If missing, rebuild it with `& $py -B tools/ai/a03_ui.py --previews` using the original local files. For the formal setup open /research/identify, set retrieval to 10 (workspace default 20), choose one of the three hybrid methods and use five-shot maximum. One and three references and the other representations are for interactive exploration only.

Sequential sliders set independent layer percentages. Joint sliders use relative units normalized by their sum. Equal nonzero settings reproduce J04. The all-zero combination is disallowed. Display rounding does not feed back into scoring. The comparison table reports original, intermediate where applicable and final ranks and scores. Select a covered shortlist row to inspect the weighted terms separately from raw B, C and R. Existing schema 2 exports retain the candidate records and add hybrid architecture, sequence, configured fractions, effective weights, selected image score, intermediate score and rank, and contributions. Joint records have no intermediate stage. An uncovered or outside candidate keeps B at each stage. No image data is exported.

Local results are under `tools/ai/outputs/ai-a04-1/verified/`. The summary includes first-stage counts, reversals, paired score means, per-species metrics and corrected/lost review indices. Cases contain ordered taxonomy UUIDs, scores, raw evidence, configurations, per-control discrepancies and intermediate and final Top-10 arrays. Append the unchanged original tail to recover full ranks. The run-1 parity fixture and verified run produced identical cases. All generated results are private.

## Verification and limits

- A fresh AI-A03.3 replay exactly matched the saved cases digest, including earlier baselines. The original split, reference selections, text and image vectors stayed unchanged.
- All 55 Python and 61 application tests passed, along with lint, type checking and production build. The local TypeScript fixture checked 49 × 44 = 2,156 hybrid and control rankings plus earlier methods. Sequential versus direct checks covered 18 × 49 × 10 = 8,820 final scores with absolute tolerance 10⁻¹² and exact rank equality.
- Chrome 159 checked all 44 cached configurations on photo #38 and exercised hybrid exports, weights, reference counts, representations, mobile layout and themes. The same image ran inference once across control changes, then once more after cropping. Live WASM inference took 1.93 s. The maximum taxonomy score difference from native was 0.00227 for that photograph. Cached parity isolates reranking from encoder differences.
- Production Identify returned five matches with one model download and no unexpected requests. The research route, controls, reference images and results were absent from the production output.
- The holdout has unequal species counts, possible shared encounters and screenshots of uncertain origin. Many settings have identical final weights or predictions. This study cannot establish generalization, deployment readiness or calibrated probabilities.
