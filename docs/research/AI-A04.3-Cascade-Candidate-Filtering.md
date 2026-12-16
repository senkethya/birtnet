# AI-A04.3 — Cascade candidate filtering

**Filtering did not improve on equal-weight global scoring.** With 20 → 5 → 2, cumulative images-first reproduced all global winners across both populations. Reversing the first evidence layer removed 41 of 49 target labels at stage two. Forty of those would have won with the same final formula and no intermediate cut.

The [master scorecard](AI-A03.1-One-Shot-Recognition.md#master-research-scorecard) gives the complete comparison, including actual list sizes, survival, Top-1/2/3/5, MRR, paired corrections and regressions, wrong promotions and matched controls. All findings are exploratory.

## Population and evidence

The evaluator consumes only the pinned [AI-A04.2](AI-A04.2-Alternative-Evidence-Scoring.md) case file. A fresh replay reproduced its SHA-256 `2f3ac5108da65182987583e87255a76f36445d2f2414163dd3ebb62e70602b3c`, including taxonomy order, photo hashes, labels and evidence. This retains 623 eligible UUIDs, six covered species, approved V02 characteristics and the maximum of five frozen image cosines per species. No image or text encoding is required for replay.

- **A** has 49 target photos across six species. Stage one retrieved 48/49 (98.0%) at 10 and 49/49 at 20. Banded Kingfisher #24 started at 14.
- **B** has 111 other photos across 29 species. Retrieval was 102/111 (91.9%) and 103/111 (92.8%). Only 8 and 26 shortlists respectively included any covered candidate.
- A, B and the 30 references have 190 distinct hashes. Historical exclusions remain intact. Possible shared encounters, repeated experiments and sparse coverage preclude independent validation.

## How a cascade works

Start with taxonomy similarity B and retrieve the first k. Rank only this set at stage two and pass survivors to stage three. Once a UUID leaves, later evidence cannot restore it. Original taxonomy position breaks score ties. R is the strongest reference cosine and C the characteristic cosine.

| Mode | Stage two | Stage three |
|---|---|---|
| C01 independent | R | C |
| C02 independent | C | R |
| C03 cumulative | mean available B,R | mean available B,C,R |
| C04 cumulative | mean available B,C | mean available B,C,R |

Independent layers sort only scored candidates into their occupied slots. An unresolved candidate keeps its incoming slot and survives even below the cutoff. Keep the first requested positions plus these unresolved rows, then compact the retained sequence without restoring taxonomy order. A missing score is null. Observed zero and negative cosines are valid scores. An unresolved first slot can therefore remain the winner. This evaluates a conservative policy under partial coverage.

Cumulative layers reuse P02 with equal weights. For available set E, S = Σx / |E| over E. The final average uses original evidence once each, avoiding double weight for the last channel. B alone remains B. A covered label may lose ground when C is lower than B, even with no change to the scores of uncovered competitors.

```python
# Photo 20, rounded. An uncovered Eared Pitta has only B.
B, C, R = .71272, .66575, .85594
other = .72004
assert (B+C)/2 < other < (B+R)/2
assert (B+C+R)/3 > other
```

The last comparison matters only if Banded Kingfisher survives. Global P02 lets all retrieved labels reach that comparison and preserves the tail. A cascade discards candidates. Survival at stage j is the fraction of all queries whose true UUID is still present. Subtract consecutive survivor counts to find losses. Top-k counts the truth in the first k final survivors. MRR averages 1/final rank with zero for an eliminated truth. A two-candidate list has no Top-3 or Top-5. The scorecard reports deeper measures only when every actual list permits them, including explicitly oversized independent lists.

## Results and order effects

The unfiltered comparators use all 623 ranks for MRR. Five uses the historical Top-10 fixed slots with 75% five-shot maximum and 25% taxonomy. Fixed uses Top-10 H03 equal thirds. Global uses Top-20 P02 equal thirds. These prefix sizes describe reranking scope. None of these comparators removes the tail.

| Mode | A Top-1 F01 / F02 / F03 / F04 / F05 | B Top-1 all five | A true survivors F04 | B true survivors F04 |
|---|---|---|---|---|
| C01 | 38 / 38 / 33 / 39 / 33 | 71 | 49 → 49 → 46 | 103 → 103 → 103 |
| C02 | 39 / 39 / 37 / 36 / 37 | 71 | 49 → 47 → 44 | 103 → 103 → 103 |
| C03 | 47 / 47 / 48 / 48 / 48 | 71 | 49 → 49 → 49 | 103 → 99 → 87 |
| C04 | 8 / 8 / 27 / 8 / 27 | 71 | 49 → 8 → 8 | 103 → 100 → 87 |

For A, taxonomy got 21, Five and Fixed 40, Global 48. For B all four got 71. At F04, C03 fixed 27 taxonomy mistakes and lost none on A. C04 fixed two and lost 15. C01 fixed 19 and lost one. C02 fixed 18 and lost three. B had no Top-1 corrections or regressions. The B MRR drop from .7495 globally to .7117 for strict two-item lists reflects the loss of lower-ranked truths.

**Actual depth.** Both independent modes exceeded the requested final depth in every formal configuration. At F04 the requested five then two became 16–20 then 16–19 on A and 16–20 then 16–20 on B. The 85 B queries without covered candidates stayed at 20. Cumulative modes always met both counts. Independent survival on B reflects guaranteed retention of unresolved labels.

**Order versus elimination.** Each no-cut control keeps k through stage two and applies the same final rule and depth. F04 and F05 share one control. The first four columns below count A winners changed by adding the intermediate cut. The last two compare winners across opposite orders with the cut in place.

| Filter | C01 | C02 | C03 | C04 | C01 vs C02 | C03 vs C04 |
|---|---|---|---|---|---|---|
| F01 | 7 | 2 | 0 | 40 | 4 | 40 |
| F02 | 7 | 2 | 0 | 40 | 4 | 40 |
| F03 | 1 | 1 | 0 | 22 | 12 | 22 |
| F04 | 7 | 2 | 0 | 41 | 7 | 41 |
| F05 | 1 | 1 | 0 | 22 | 12 | 22 |

- C03 and C04 without a cut reproduce the corresponding P02 prefix exactly. Their filtered differences isolate elimination because the final score is identical. With ten intermediate slots, C04 discarded 22 A truths, 21 recoverable winners. With five at initial depth 20, it discarded 41, including 40 recoverable winners. C03 lost no recoverable A winner. At F03 its ordered final five matched its control for every photo in both populations.
- Independent orders also differ without filtering because the final signal changes. At 20 → 20 → 2, C01 got 32 and C02 got 38 on A. Filtering to five first raised C01 to 39 and lowered C02 to 36. The R cut removed competing candidates without removing an A truth. The C cut removed two recoverable Stork-billed Kingfishers (#30 and #31). Order differences cannot all be attributed to filtering.
- On B neither order changed any winner. At F03 C04 changed four ordered final lists versus its control. C03 retained four incorrectly promoted covered candidates, none first. At F04 no covered species was falsely promoted on B. A false promotion here counts an incorrect covered final survivor above its own taxonomy rank, including movement when intervening candidates disappear. AI-A04.2 specifically counted passes of uncovered slots. These measures differ.

## Difficult cases

F04 traces give stage-two → stage-three position before each cut. × means removed there. A dash indicates missing evidence or no later rank. The first species in each photo group is the expected label.

| Photo | Species | B rank | B | C | R | C01 | C02 | C03 | C04 |
|---|---|---|---|---|---|---|---|---|---|
| 28 | Banded Kingfisher | 3 | 0.72485 | 0.65128 | 0.8556 | 3→2 | 2→3× | 2→2 | 16×→— |
| 28 | Black-backed Dwarf-Kingfisher | 2 | 0.72709 | 0.64604 | 0.88944 | 2→3× | 3→2 | 1→1 | 17×→— |
| 28 | Eared Pitta | 1 | 0.73386 | — | — | 1→1 | 1→1 | 4→3× | 1→1 |
| 20 | Banded Kingfisher | 5 | 0.71272 | 0.66575 | 0.85594 | 2→2 | 2→2 | 1→1 | 6×→— |
| 20 | Eared Pitta | 1 | 0.72004 | — | — | 1→1 | 1→1 | 4→4× | 1→1 |
| 68 | Bar-bellied Pitta | 5 | 0.7182 | 0.68702 | 0.9417 | 1→1 | 1→1 | 1→1 | 7×→— |
| 68 | Fairy Pitta | 1 | 0.76919 | 0.66952 | 0.88103 | 5→5× | 8×→— | 2→2 | 4→1 |
| 38 | Blue Pitta | 2 | 0.72218 | 0.6621 | 0.95256 | 1→1 | 1→1 | 1→1 | 8×→— |
| 38 | Fairy Pitta | 1 | 0.72916 | 0.61459 | 0.8238 | 3→3× | 3→3× | 3→3× | 20×→— |
| 72 | Fairy Pitta | 1 | 0.76099 | 0.65511 | 0.9701 | 1→1 | 4→1 | 1→1 | 3→1 |
| 72 | Blue Pitta | 7 | 0.68226 | 0.66788 | 0.81253 | 7×→— | 1→4× | 3→5× | 6×→— |
| 72 | Bar-bellied Pitta | 4 | 0.69751 | 0.64566 | 0.87736 | 4→4× | 7×→— | 2→2 | 8×→— |
| 30 | Stork-billed Kingfisher | 1 | 0.76419 | 0.60587 | 0.95794 | 1→1 | 7×→— | 1→1 | 7×→— |
| 30 | Black-backed Dwarf-Kingfisher | 10 | 0.68025 | 0.60996 | 0.83204 | 7×→— | 1→1 | 2→4× | 18×→— |
| 0 | Black-backed Dwarf-Kingfisher | 2 | 0.73098 | 0.6365 | 0.94295 | 2→2 | 4→2 | 1→1 | 15×→— |
| 0 | Stork-billed Kingfisher | 6 | 0.7138 | 0.59492 | 0.8397 | 4→4× | 6×→— | 2→4× | 18×→— |

- **#28** never won. C03 moved Eared Pitta below both kingfishers. Black-backed Dwarf-Kingfisher's R advantage exceeded Banded's small C advantage. C04 dropped both before R could contribute. Independent orders kept the uncovered leader. On #20 C03 instead recovered Banded.
- **#68** Bar-bellied Pitta beat Fairy on both C and R. C04 dropped the truth at seventh and Fairy eventually won. **#38** C04 dropped Blue and Fairy together, leaving Rufous-headed Robin first. **#72** Fairy survived even though Blue had stronger C.
- **#30** C02 removed Stork-billed before its strong .95794 image evidence could help, promoting Black-backed. In the reverse example **#0**, C03 correctly moved Black-backed first while C04 lost both kingfishers.

## F04 per-species first-choice hits

Divide each count by n. The last column counts correct labels still present after stage two of C04. The local summary contains all other configurations, ranks and retention histograms by species.

### A · Target species

| Species | n | B | Global | C01 | C02 | C03 | C04 | C04 S2 survival |
|---|---|---|---|---|---|---|---|---|
| Banded Kingfisher | 14 | 5 | 13 | 11 | 8 | 13 | 1 | 1 |
| Bar-bellied Pitta | 7 | 0 | 7 | 3 | 4 | 7 | 1 | 1 |
| Black-backed Dwarf-Kingfisher | 5 | 4 | 5 | 4 | 4 | 5 | 0 | 0 |
| Blue Pitta | 15 | 4 | 15 | 14 | 14 | 15 | 1 | 1 |
| Fairy Pitta | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Stork-billed Kingfisher | 4 | 4 | 4 | 3 | 2 | 4 | 1 | 1 |

### B · Non-target species

| Species | n | B | Global | C01 | C02 | C03 | C04 | C04 S2 survival |
|---|---|---|---|---|---|---|---|---|
| Annam Prinia | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Asian Green Bee-eater | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Baikal Bush Warbler | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Black-headed Parrotbill | 6 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| Black-throated Sunbird | 5 | 4 | 4 | 4 | 4 | 4 | 4 | 5 |
| Black-throated Tit | 6 | 3 | 3 | 3 | 3 | 3 | 3 | 6 |
| Blue-tailed Bee-eater | 5 | 5 | 5 | 5 | 5 | 5 | 5 | 5 |
| Brown Prinia | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| Burmese Nuthatch | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Chestnut-headed Partridge | 8 | 1 | 1 | 1 | 1 | 1 | 1 | 6 |
| Collared Falconet | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| Collared Owlet | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Common Kingfisher | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| Davison's Leaf Warbler | 4 | 1 | 1 | 1 | 1 | 1 | 1 | 4 |
| Eastern Marsh Harrier | 5 | 1 | 1 | 1 | 1 | 1 | 1 | 5 |
| Ferruginous Flycatcher | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Golden-fronted Leafbird | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| Gray-capped Pygmy Woodpecker | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Green-eared Barbet | 3 | 3 | 3 | 3 | 3 | 3 | 3 | 3 |
| Lesser Shortwing | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| Malaysian Plover | 6 | 2 | 2 | 2 | 2 | 2 | 2 | 6 |
| Mountain Fulvetta | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| Narcissus Flycatcher | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
| Orange-headed Thrush | 4 | 4 | 4 | 4 | 4 | 4 | 4 | 4 |
| Red-headed Vulture | 7 | 7 | 7 | 7 | 7 | 7 | 7 | 7 |
| Red-vented Barbet | 2 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| Sakhalin Leaf Warbler | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| Shikra | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Yellow-eyed Babbler | 10 | 9 | 9 | 9 | 9 | 9 | 9 | 10 |

## Manual replay and inspection

Use the existing locked environment and private AI-A04.2 run-1. The final local fixture is run-2. Use that name once on a fresh checkout for parity tests. Existing directories are protected. The earlier local run-1 used a superseded slot reset and is excluded from these results.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/a04_cascade.py repeat-3
tools/ai/.venv/Scripts/python.exe -B -m unittest discover -s tools/ai
npm run lint
npm test -- --no-file-parallelism
npm run build
node scripts/check-research.mjs
node scripts/check-browser.mjs --built (Import-Csv tools/ai/outputs/ai-a03-1/split.csv)[38].path
npm run dev -- --host 127.0.0.1
```

In [Research](AI-A03.1.1-Research-UI.md) at `/research/identify`, identify once, select C01–C04, set retrieval and the two retention counts, and choose five references with maximum aggregation. Set intermediate retention equal to retrieval for the control. Other reference modes are interactive only. Display limits the taxonomy-ordered investigation table. Select All to inspect every eliminated species. Search for the expected species to see its outcome. JSON retains query metadata and includes stage populations, settings, missing-data policy, traces, elimination reasons and expected survival. Keep private exports local.

The ignored `tools/ai/outputs/ai-a04-3/<run>/cases.json` stores both populations keyed back to the frozen source by checksum, photo hash and UUID. Initial IDs are the first k in the pinned order. Each layer stores ranked IDs, available scores and retained IDs. The summary groups by population, species or all, and setting. Gain, loss, false winner and recovery arrays use the existing population-specific indices.

## Verification

- Repeated final cases and summaries were byte-identical. Case SHA-256 was `ece0355a6a341f9518d6075511e7bc87dd6c44894a10374bd1686536eaf8df84`.
- Python passed 62 tests. TypeScript matched 5,760 cascades including controls, 81,612 available stage scores within 10⁻¹², nulls, survival, ranks and retained IDs. The full suite passed 65 tests on rerun. The existing installer restart assertion intermittently reported storage failure both in the suite and alone. Installer code is unchanged.
- Lint, type checking, production build and Chrome 159 checks passed. One query inference served all mode changes. Chrome exercised exports, eliminated-row inspection, mobile Khmer layout, themes and crop. Production WASM returned five suggestions with one model download, 1.76 s inference and no unexpected requests. The build scan found no research controls or private experiment files.
