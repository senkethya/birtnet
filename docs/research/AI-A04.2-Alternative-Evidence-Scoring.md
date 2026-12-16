# AI-A04.2 — Alternative evidence scoring and global reranking

**Seven additional target photos were identified correctly by allowing movement across uncovered slots.** Widening retrieval from 10 to 20 recovered one more. Equal-weight averaging at K=20 reached 48/49 (98.0%) on covered species and retained 71/111 (64.0%) on the other species. Additive points matched that target result but lost 17 correct non-target predictions. The [master scorecard](AI-A03.1-One-Shot-Recognition.md#master-research-scorecard) includes every setting, both denominators, reciprocal ranks and paired gains and losses.

## Frozen inputs and separation

- **A** uses the same 49 query hashes and labels as AI-A04.1 and the same five references for each of six species as AI-A03.3. Sheet indices below are stable. Earlier inventory roles changed during reference selection. Only the final frozen split defines A.
- **B** uses 111 eligible evaluation photos across 29 other species from the historical AI-A01 test inventory. Of 117, one tentative identification and five potential Rufous-tailed Robin records were outside this evaluation. The surviving checksum-to-UUID map matches the eligible evaluation rows of the original manifest. Existing duplicate exclusions remain in effect, including 104 matching library copies outside the evaluation. B indices are zero-based in filtered control order.
- Before scoring, the two populations and 30 references gave 190 distinct SHA-256 values. The replay checks population digests, frozen selections, original ranks and Top-5 identities, prior target evidence and the V02 digest. No new photos, inference or text edits. Distinct hashes do not eliminate burst, encounter or source correlation. These are reused exploratory data.
- With 623 original eligible candidates, retrieval at 10 and 20 was 48/49 and 49/49 for A, 102/111 and 103/111 for B. A #24 was missing at 10. B indices 6, 7, 8, 11, 38, 39, 40, 41 and 100 were missing at 10. Only #8 returned at 20. All misses retain their full original ranks in mean reciprocal rank (MRR), the average of 1/rank.

## Scoring

B denotes query cosine with a taxonomy vector, C with the approved V02 combined description, R the maximum query cosine across five frozen reference images. Dataset B is a population label. Each method starts from the same taxonomy order. Only the first K candidates are eligible to move, with original rank breaking ties. Append the unchanged tail even if its raw scores exceed enhanced scores.

| Setting | B | C | R |
|---|---:|---:|---:|
| W01 | .50 | .25 | .25 |
| W02 | 1/3 | 1/3 | 1/3 |
| W03 | .20 | .40 | .40 |
| W04 | .25 | .25 | .50 |
| W05 | .25 | .50 | .25 |

1. **P01 fixed** reuses H03. Sort covered candidates by bB + cC + rR into the slots they already occupy. Uncovered positions stay fixed.
2. **P02 available average** sorts the entire shortlist by Σ(wᵢ xᵢ) / Σwᵢ over present channels. B alone stays B. The interactive all-zero available-weight edge case also keeps B.
3. **P03 points** sorts by 100 Σ(wᵢ xᵢ) over present channels. W01 gives 50B + 25C + 25R. A missing channel adds zero points. A measured zero is present and contributes zero, while a negative observation subtracts points. Coverage is shown separately. Only the shortlist uses the point scale.
4. **P04 relative** sorts by B + a(C − mean C) + a(R − mean R) with a equal to .25, .50 or .75. Each mean includes the candidate and uses only available values in this shortlist. Skip a term for missing data or fewer than two observations. Each channel's adjustments sum to zero, but a large positive deviation can still displace an uncovered leader. Changing K can change the center. The result need not lie in the cosine range.

```python
from a04_global import score, WEIGHTS
w = WEIGHTS["W01"]
print(score(.60, 0, None, "P02", w, (None, None)))  # .30 / .75 = .40
print(score(.60, 0, None, "P03", w, (None, None)))  # 30 points, 75% available
print(score(.60, .50, .80, "P04", (1, .5, .5), (.60, .70)))  # .60
```

## Paired results

Entries are correct counts at ranks 1/3/5 followed by MRR. P01–03 use W02 here. P04 uses .75 with W02 as the fixed comparison because no fixed coefficient equivalent exists. In the scorecard, other global settings compare against their own fixed weights at the same K.

| Policy | A, K=10 | A, K=20 | B, K=10 | B, K=20 |
|---|---|---|---|---|
| Taxonomy | 21/37/45 · .6209 | 21/37/45 · .6209 | 71/95/100 · .7495 | 71/95/100 · .7495 |
| Fixed | 40/48/48 · .8926 | 41/49/49 · .9116 | 71/95/100 · .7495 | 71/95/100 · .7495 |
| Average | 47/48/48 · .9708 | 48/49/49 · .9898 | 71/95/100 · .7495 | 71/95/100 · .7495 |
| Points | 47/48/48 · .9708 | 48/49/49 · .9898 | 65/93/100 · .7158 | 54/89/99 · .6570 |
| Relative | 47/48/48 · .9708 | 48/49/49 · .9898 | 71/95/100 · .7495 | 69/95/100 · .7405 |

### Nine prior errors

| A indices | Expected | Original first choice | Original true ranks | P02 W02 outcome |
|---|---|---|---|---|
| 0 | Black-backed Dwarf-Kingfisher | Black-capped Kingfisher | 2 | First at both K |
| 15 | Banded Kingfisher | White-throated Rock-Thrush | 2 | First at both K |
| 20 | Banded Kingfisher | Eared Pitta | 5 | First at both K |
| 24 | Banded Kingfisher | Black-backed Dwarf-Kingfisher | 14 | First only at 20, also fixed at 20 |
| 28 | Banded Kingfisher | Eared Pitta | 3 | Second at both K |
| 51 | Blue Pitta | Rufous-headed Robin | 3 | First at both K |
| 65 | Bar-bellied Pitta | Green Cochoa | 3 | First at both K |
| 66, 71 | Bar-bellied Pitta | Blue-winged Pitta | 4, 6 | First at both K |

For #28, Black-backed Dwarf-Kingfisher scored (.7271, .6460, .8894) against Banded Kingfisher (.7248, .6513, .8556). The small C advantage did not offset B and R. No tested setting put the truth first. At K=20 P02 W02 fixed 27 taxonomy errors with zero losses. Some blends lost a previously correct Banded Kingfisher #16 to Black-backed Dwarf-Kingfisher, including P02 W04 at 20 and W05 at both sizes.

### Coverage bias

A promotion counts a covered candidate once per query when fewer uncovered candidates precede it after reranking. Even a fixed swap can cross a stationary uncovered slot. Displacement separately means an uncovered candidate actually fell in rank. An incorrect promotion is a pass by any species other than the label. A false win is such a pass ending first, even if the former winner was already wrong.

Only 8/111 B photos at K=10 and 26/111 at K=20 exposed any covered candidate. At 20 the 42 covered query-candidate pairs averaged B=.6649, C=.5709 and R=.7054. For A's 178 pairs these were .7108, .6138 and .8206. Text and image similarities have different distributions, and taking a maximum selects the strongest of five matches. Equal units do not imply interchangeable evidence or probabilities.

- P02 W02 at 20 promoted 58 candidates on A, 38 incorrectly, with one wrong promoted winner. On B it made ten incorrect promotions below first place. Preserved aggregate accuracy does not rule out bias.
- P03 at every setting promoted all 13 covered candidates on B at 10 and all 42 at 20. A covered species won every exposed query. Six and 17 previously correct winners were lost respectively. At 20 with W02, the 26 false wins went to Blue Pitta (12), Stork-billed Kingfisher (7), Black-backed Dwarf-Kingfisher (5) and Bar-bellied Pitta (2). A typical uncovered candidate receives only a third of its cosine on the equivalent fractional scale, while covered candidates accumulate three generally positive terms.
- P04 at .75 and 20 lost Common Kingfisher #43 and #44 to Stork-billed Kingfisher. Lower coefficients avoided those losses but found fewer target winners. The sample cannot establish a safe weight, calibrated confidence or independent generalization.

## Per-species accuracy

K=20 with the same settings as the paired table. Divide each Top-1/3/5 count by the row's photo count. The local summary includes every species at every setting.

### A · Covered

| Species | Photos | Taxonomy | Fixed | Average | Points | Relative |
|---|---|---|---|---|---|---|
| Banded Kingfisher | 14 | 5/8/11 | 11/14/14 | 13/14/14 | 13/14/14 | 13/14/14 |
| Bar-bellied Pitta | 7 | 0/2/6 | 4/7/7 | 7/7/7 | 7/7/7 | 7/7/7 |
| Black-backed Dwarf-Kingfisher | 5 | 4/5/5 | 4/5/5 | 5/5/5 | 5/5/5 | 5/5/5 |
| Blue Pitta | 15 | 4/14/15 | 14/15/15 | 15/15/15 | 15/15/15 | 15/15/15 |
| Fairy Pitta | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |
| Stork-billed Kingfisher | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |

### B · Uncovered

| Species | Photos | Taxonomy | Fixed | Average | Points | Relative |
|---|---|---|---|---|---|---|
| Annam Prinia | 1 | 1/1/1 | 1/1/1 | 1/1/1 | 1/1/1 | 1/1/1 |
| Asian Green Bee-eater | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 1/4/4 | 4/4/4 |
| Baikal Bush Warbler | 1 | 1/1/1 | 1/1/1 | 1/1/1 | 1/1/1 | 1/1/1 |
| Black-headed Parrotbill | 6 | 0/0/2 | 0/0/2 | 0/0/2 | 0/0/2 | 0/0/2 |
| Black-throated Sunbird | 5 | 4/5/5 | 4/5/5 | 4/5/5 | 4/5/5 | 4/5/5 |
| Black-throated Tit | 6 | 3/6/6 | 3/6/6 | 3/6/6 | 3/6/6 | 3/6/6 |
| Blue-tailed Bee-eater | 5 | 5/5/5 | 5/5/5 | 5/5/5 | 1/5/5 | 5/5/5 |
| Brown Prinia | 1 | 0/1/1 | 0/1/1 | 0/1/1 | 0/1/1 | 0/1/1 |
| Burmese Nuthatch | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |
| Chestnut-headed Partridge | 8 | 1/5/6 | 1/5/6 | 1/5/6 | 0/1/5 | 1/5/6 |
| Collared Falconet | 1 | 1/1/1 | 1/1/1 | 1/1/1 | 1/1/1 | 1/1/1 |
| Collared Owlet | 4 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Common Kingfisher | 3 | 3/3/3 | 3/3/3 | 3/3/3 | 0/1/3 | 1/3/3 |
| Davison's Leaf Warbler | 4 | 1/4/4 | 1/4/4 | 1/4/4 | 1/4/4 | 1/4/4 |
| Eastern Marsh Harrier | 5 | 1/3/5 | 1/3/5 | 1/3/5 | 1/3/5 | 1/3/5 |
| Ferruginous Flycatcher | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |
| Golden-fronted Leafbird | 3 | 3/3/3 | 3/3/3 | 3/3/3 | 3/3/3 | 3/3/3 |
| Gray-capped Pygmy Woodpecker | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |
| Green-eared Barbet | 3 | 3/3/3 | 3/3/3 | 3/3/3 | 2/3/3 | 3/3/3 |
| Lesser Shortwing | 2 | 2/2/2 | 2/2/2 | 2/2/2 | 2/2/2 | 2/2/2 |
| Malaysian Plover | 6 | 2/6/6 | 2/6/6 | 2/6/6 | 2/6/6 | 2/6/6 |
| Mountain Fulvetta | 2 | 2/2/2 | 2/2/2 | 2/2/2 | 2/2/2 | 2/2/2 |
| Narcissus Flycatcher | 2 | 2/2/2 | 2/2/2 | 2/2/2 | 2/2/2 | 2/2/2 |
| Orange-headed Thrush | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 2/4/4 | 4/4/4 |
| Red-headed Vulture | 7 | 7/7/7 | 7/7/7 | 7/7/7 | 4/7/7 | 7/7/7 |
| Red-vented Barbet | 2 | 0/2/2 | 0/2/2 | 0/2/2 | 0/2/2 | 0/2/2 |
| Sakhalin Leaf Warbler | 3 | 0/3/3 | 0/3/3 | 0/3/3 | 0/3/3 | 0/3/3 |
| Shikra | 1 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| Yellow-eyed Babbler | 10 | 9/10/10 | 9/10/10 | 9/10/10 | 9/10/10 | 9/10/10 |

## Local replay

From the repository root with the existing Python environment and private outputs from AI-A01, inventory-2, control-4, AI-A02.5, AI-A03.3 and AI-A04.1 in place, use a fresh run name. The parity test reads the original `run-1` directory. Use that name on the first run in a fresh workspace.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/a04_global.py repeat-2
tools/ai/.venv/Scripts/python.exe -B -m unittest discover -s tools/ai
npm run lint
npm test -- --no-file-parallelism
npm run build
node scripts/check-research.mjs
node scripts/check-browser.mjs --built (Import-Csv tools/ai/outputs/ai-a03-1/split.csv)[38].path
npm run dev -- --host 127.0.0.1
```

Private `tools/ai/outputs/ai-a04-2/<run>/cases.json` stores hash, UUID, full baseline order, evidence and final shortlist scores with promotion and displacement UUIDs. `summary.json` stores denominators, correct counts, MRR, absences, passes and paired change indices by population, species or `all`, then setting such as `20-P02-W02`. Reconstruct the tail from the original order. Keep both files local.

Use the [development workspace](AI-A03.1.1-Research-UI.md) at `/research/identify` with existing private vectors. Identify once, select Joint hybrid, five references, maximum and retrieval 10 or 20. Choose P01–P03 and set relative sliders in B/C/R order (equal values for thirds), or P04 and the shared coefficient. Other joint reference modes are available for inspection. Sequential layers keep their earlier fixed policy. Sorting a column only changes the view.

The comparison table and JSON include raw evidence, ranks, movement, membership, individual contributions, combined score and displacement. Missing cosines are null (— on screen) even if the associated points are zero. Coverage uses available configured weight or a source count for P04. JSON also records policy, hybrid configuration and number of sources. Changing scoring controls reuses the query and comparison evidence. Exports may contain private notes and identifiers.

## Verification

- Two runs produced byte-identical summaries and cases. Cases SHA-256 was `2f3ac5108da65182987583e87255a76f36445d2f2414163dd3ebb62e70602b3c`. All 245 fixed Top-10 target replays matched the corresponding AI-A04.1 joint scores and orders exactly.
- Python and TypeScript agreed on 5,760 rankings, displacement lists and 86,400 shortlist scores within 10⁻¹², with unchanged tails. Earlier research fixture tests passed. Python passed 58 tests. Vitest passed 63 tests serially. In parallel the unrelated installer restart assertion intermittently reported storage failure. All nine installer tests passed in isolation. Lint, type checking and production build passed.
- Chrome 159 exercised the four policies, JSON exports, existing methods, mobile and desktop, themes, Khmer interface and crop. One inference served all control changes before a new crop. Live research inference on #38 took 2.45 s with maximum taxonomy difference .00227 from the native fixture. Cached parity isolates scoring from that encoder difference.
- Built Identify returned five suggestions using WASM in 1.98 s of inference with one model download and no unexpected requests. The production output scan found no research routes, vectors, previews or case artifacts. This work changes no production ranking.
