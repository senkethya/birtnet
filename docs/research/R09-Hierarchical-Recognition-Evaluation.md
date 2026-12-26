# R09 · Hierarchical recognition evaluation

**Global BioCLIP B led on the current 311 unique files, the 97 labelled additions and the historical records.** On the current set it identified 186/311 (59.8%). Restricting B to the G07 family corrected four errors and lost 40 previously correct answers, yielding 150/311 (48.2%). Adaptive family retrieval gave 136/311. No tested hierarchy beat global B overall.

Restricting C-V08 to the G07 genus increased hits from 32 to 66 (45 gains, 11 losses). Of the 66 wins, 32 had only one eligible candidate and another four had only one scorable candidate. Where the target had a score and at least two candidates had scores, C won 30/87. This conditional fraction describes the survivors only. It cannot establish better anatomical recognition. No policy was selected or deployed.

## Inventory and boundaries

- SHA-256 over source bytes identified 311 distinct files among 363 current paths (256 JPEG, 83 PNG, one AVIF, 16 NEF and seven CR2). There are 52 additional copies. Sidecars and non-image files were ignored. Labels span 64 species, 54 genera and 32 families. One identical file appeared in Small Minivet and Yellow-eyed Babbler folders during inventory refresh. After owner cleanup, neither path remained. The final inventory has no unresolved current labels or hash conflicts. Folder matches used catalogue English/scientific names, the existing evaluation mapping, explicit spelling aliases and confirmed owner corrections. Collection names never supplied species labels.
- History retains 223 records across seven partitions, including two owl overlaps, hence 221 distinct hashes. Historical Kingfishers had family truth only. Keep all 15 in family metrics and exclude them only from historical species/genus denominators. The separate reconciled223 view uses nested folder matches for those exact hashes. It leaves historical labels untouched.
- The directory shares 214 unique hashes with history. Seven historical warbler photos are absent. There are 97 new hashes. The additions are not necessarily independent. The combined union contains 318 labelled hashes. Current and combined use one vector per hash, preferring the later frozen owl record where two historical preprocessing paths exist. The two frozen vectors remain separate in history. Collection reports deduplicate internally and overlap the individual folders. Do not add the rows together.
- The 238 current targets with C evidence leave 73 uncovered, including 30 Verditer Flycatchers. Five Rufous-tailed Robins are outside the eligible B population too. All remain in end-to-end denominators. Exact hashing cannot separate encounters, RAW/JPEG pairs or edited copies. References, prior exploratory cases and uneven species counts preclude an independent or national accuracy claim.

## Frozen execution

Replayed the development workspace's taxonomicRows, speciesRows and orderRows from cached vectors. All 223 historical B and C winners and target ranks and the G04 and Adaptive family winners reproduced V08 run-2. The 214 historical overlaps and 11 other inventory-2 vectors were reused. The remaining 86 labelled hashes each required one CPU INT8 inference. One additional vector cached before the conflict emerged is unused. New images use V07 full-frame bicubic fit with neutral padding at 224 square and existing normalization. RAW inputs use camera JPEG previews, without RAW development. Frozen inputs retain historical preprocessing. No new prompts, weights, profile selection or image improvements.

- BioCLIP 2 revision `2957b322090f9cb17ae72c71981c7218a28d81e0`, INT8 SHA-256 `e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b`.
- eBird/Clements v2026 dataset 0.2.2. B matrix `31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1`. C uses the existing combined V08-characteristics-450-draft-1, package `a2b0118902811fbdf8b0c5c4bdc6b5d1a367127e53b5eeecd034d6fa7cf8c9bd`.
- V07-taxonomic-vocabulary-1, V07.1 extra profiles and V07.2-adaptive-profiles-draft-1. Adaptive uses G06 for Coturnix and Turnix, G04 for the other 350 genera. Exact file digests including eligibility and scorer sources are in summary.json under revisions.

## Independent taxonomy

All 93 families and 352 genera compete at their respective levels. F profiles have no genus output. G profiles and Adaptive take each family's maximum across its genera. No family prediction conditions genus scores. The signed margin is target cosine minus best rival, averaged where defined. Top-K columns are percentages on 311 unique current hashes. MRR uses reciprocal one-based rank.

| Method | Level | Hits | Top-1 | Top-3 | Top-5 | MRR | Margin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F01 | F | 72 | 23.2 | 29.9 | 31.8 | 0.293 | -0.09462 |
| F02 | F | 104 | 33.4 | 45.0 | 51.1 | 0.433 | -0.04529 |
| F03 | F | 112 | 36.0 | 52.4 | 59.2 | 0.480 | -0.02312 |
| F04 | F | 143 | 46.0 | 58.5 | 67.2 | 0.560 | -0.00796 |
| G01 | F | 134 | 43.1 | 59.5 | 64.3 | 0.532 | -0.02252 |
| G01 | G | 51 | 16.4 | 33.4 | 36.7 | 0.261 | -0.11527 |
| G02 | F | 182 | 58.5 | 72.3 | 77.5 | 0.680 | 0.00308 |
| G02 | G | 88 | 28.3 | 37.6 | 45.7 | 0.369 | -0.04279 |
| G03 | F | 181 | 58.2 | 72.3 | 83.0 | 0.684 | 0.00600 |
| G03 | G | 91 | 29.3 | 46.0 | 52.1 | 0.409 | -0.03054 |
| G04 | F | 199 | 64.0 | 79.4 | 86.2 | 0.730 | 0.01583 |
| G04 | G | 106 | 34.1 | 55.9 | 67.5 | 0.485 | -0.01889 |
| G05 | F | 207 | 66.6 | 79.7 | 85.5 | 0.752 | 0.01700 |
| G05 | G | 109 | 35.0 | 61.4 | 68.8 | 0.503 | -0.01765 |
| G06 | F | 191 | 61.4 | 82.0 | 86.5 | 0.730 | 0.01456 |
| G06 | G | 102 | 32.8 | 56.6 | 62.7 | 0.472 | -0.02124 |
| G07 | F | 219 | 70.4 | 82.3 | 85.9 | 0.778 | 0.01856 |
| G07 | G | 139 | 44.7 | 61.7 | 67.5 | 0.558 | -0.01154 |
| G08 | F | 199 | 64.0 | 79.7 | 83.9 | 0.736 | 0.00999 |
| G08 | G | 111 | 35.7 | 53.1 | 58.2 | 0.471 | -0.02672 |
| Adaptive | F | 201 | 64.6 | 80.4 | 86.2 | 0.738 | 0.01600 |
| Adaptive | G | 108 | 34.7 | 57.2 | 67.5 | 0.492 | -0.01867 |

## Species discrimination and retrieval safety

A and B are global. C, D and E use C-V08 with family, genus and union respectively. F, G and H use B with the same three gates. The gate always uses the method's own first predictions. Union by UUID matched family on every tested vector because the highest genus sets its family maximum. The same-method union cannot recover an alternative family in these runs.

Current Top-1 counts out of 311 by gate. The global controls are 186 for A and 32 for B.

| Method | C | D | E | F | G | H |
| --- | --- | --- | --- | --- | --- | --- |
| F01 | 22 | — | — | 54 | — | — |
| F02 | 28 | — | — | 69 | — | — |
| F03 | 27 | — | — | 78 | — | — |
| F04 | 38 | — | — | 102 | — | — |
| G01 | 29 | 29 | 29 | 74 | 42 | 74 |
| G02 | 46 | 37 | 46 | 124 | 76 | 124 |
| G03 | 46 | 43 | 46 | 126 | 80 | 126 |
| G04 | 50 | 60 | 50 | 135 | 96 | 135 |
| G05 | 51 | 62 | 51 | 133 | 92 | 133 |
| G06 | 50 | 61 | 50 | 128 | 88 | 128 |
| G07 | 47 | 66 | 47 | 150 | 121 | 150 |
| G08 | 52 | 54 | 52 | 139 | 100 | 139 |
| Adaptive | 53 | 65 | 53 | 136 | 97 | 136 |

Current full-population results. Top-K, macro species Top-1, retrieval retention and pooled candidate C coverage are percentages. Gain/loss pairs compare Top-1 with each global scorer separately. Single shows correct/total with exactly one retained UUID, before scoring availability.

| Run | Method | Top-1 | Top-3 | Top-5 | Macro | Kept | Mean / median | C cover | Single | vs B | vs C |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | global | 59.8 | 74.9 | 80.4 | 74.4 | 98.4 | 623.0 / 623 | 65.0 | 0/0 | 0/0 | 172/18 |
| B | global | 10.3 | 20.3 | 28.0 | 14.4 | 98.4 | 623.0 / 623 | 65.0 | 0/0 | 18/172 | 0/0 |
| C | G07 | 15.1 | 33.1 | 47.6 | 23.0 | 68.8 | 13.8 / 10 | 56.3 | 0/5 | 14/153 | 22/7 |
| C | Adaptive | 17.0 | 33.4 | 45.7 | 22.5 | 64.6 | 12.4 / 10 | 61.2 | 0/6 | 19/152 | 23/2 |
| D | G07 | 21.2 | 37.3 | 39.5 | 28.2 | 44.7 | 2.5 / 2 | 73.9 | 32/131 | 11/131 | 45/11 |
| D | Adaptive | 20.9 | 29.9 | 31.8 | 27.1 | 34.7 | 2.1 / 1 | 73.7 | 34/167 | 12/133 | 45/12 |
| E | G07 | 15.1 | 33.1 | 47.6 | 23.0 | 68.8 | 13.8 / 10 | 56.3 | 0/5 | 14/153 | 22/7 |
| E | Adaptive | 17.0 | 33.4 | 45.7 | 22.5 | 64.6 | 12.4 / 10 | 61.2 | 0/6 | 19/152 | 23/2 |
| F | G07 | 48.2 | 61.1 | 64.3 | 63.7 | 68.8 | 13.8 / 10 | 56.3 | 0/5 | 4/40 | 134/16 |
| F | Adaptive | 43.7 | 56.9 | 60.1 | 55.6 | 64.6 | 12.4 / 10 | 61.2 | 0/6 | 4/54 | 119/15 |
| G | G07 | 38.9 | 44.4 | 44.7 | 43.9 | 44.7 | 2.5 / 2 | 73.9 | 37/131 | 24/89 | 102/13 |
| G | Adaptive | 31.2 | 34.4 | 34.7 | 36.0 | 34.7 | 2.1 / 1 | 73.7 | 35/167 | 20/109 | 79/14 |
| H | G07 | 48.2 | 61.1 | 64.3 | 63.7 | 68.8 | 13.8 / 10 | 56.3 | 0/5 | 4/40 | 134/16 |
| H | Adaptive | 43.7 | 56.9 | 60.1 | 55.6 | 64.6 | 12.4 / 10 | 61.2 | 0/6 | 4/54 | 119/15 |

In full mode B can score 623 and C can score 405. The global retrieval frame has 623 eligible UUIDs before score availability. In matched mode both score the same 405 before applying identical gates. On the 238 covered current targets, global B got 153/238 against 32/238 for C in matched mode. With the full B population on those same photos B got 146/238. With all 311 targets in matched mode the counts remain 153 and 32. Uncovered targets cannot win. Missing scores are never zero.

| Gate | Adaptive retained | Mean / median candidates | G07 retained | Mean / median candidates |
| --- | --- | --- | --- | --- |
| First family | 201 | 12.38 / 10 | 214 | 13.83 / 10 |
| First three families | 245 | 28.06 / 21 | 251 | 33.15 / 27 |
| First genus | 108 | 2.13 / 1 | 139 | 2.49 / 2 |
| First three genera | 178 | 5.46 / 5 | 192 | 5.79 / 5 |
| Union | 201 | 12.38 / 10 | 214 | 13.83 / 10 |

These Top-3 gates measure retention only. For G07, 219 correct family predictions retained 214 targets because five were ineligible. Family-gated B lost 97 targets before scoring and missed another 64 during discrimination. G07 genus-gated C excluded 172, lacked target coverage on 73 and returned no prediction on 74. These categories overlap. An incorrect outcome may carry family or genus errors for gates used, retrieval exclusion, missing C, discrimination when the target was scored, or unavailable evidence for empty scoring or ineligible targets. Per-case ranks and margins are blank when undefined.

## Partition and collection checks

Correct counts, full populations. F and G columns use Adaptive taxonomy. The last four columns apply Adaptive gates. The union reproduces the family gate. Historical Kingfishers lack species-level truth in their frozen record.

| Scope | N | F | G | Global B | Global C | Family B | Genus B | Family C | Genus C |
|---|---|---|---|---|---|---|---|---|---|
| held | 49 | 49 | 28 | 21 | 8 | 23 | 23 | 13 | 12 |
| uncovered | 100 | 68 | 41 | 67 | 8 | 46 | 32 | 17 | 19 |
| control | 11 | 4 | 2 | 4 | 0 | 3 | 1 | 0 | 2 |
| reference | 30 | 26 | 17 | 17 | 8 | 18 | 17 | 6 | 14 |
| historical Kingfishers | 15 | 15 | — | — | — | — | — | — | — |
| historical owls | 9 | 9 | 5 | 5 | 0 | 5 | 5 | 2 | 5 |
| historical Quails | 9 | 7 | 7 | 8 | 0 | 7 | 7 | 3 | 4 |
| reconciled223 | 223 | 178 | 103 | 134 | 28 | 115 | 88 | 45 | 59 |
| current Kingfishers | 15 | 15 | 3 | 12 | 4 | 13 | 3 | 4 | 3 |
| current owls | 9 | 9 | 5 | 5 | 0 | 5 | 5 | 2 | 5 |
| current quails | 15 | 11 | 11 | 13 | 1 | 11 | 11 | 4 | 5 |
| paradise-flycatchers | 11 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| Paradoxornithidae | 16 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| unique | 311 | 201 | 108 | 186 | 32 | 136 | 97 | 53 | 65 |
| new | 97 | 32 | 12 | 53 | 4 | 22 | 10 | 8 | 6 |
| combined | 318 | 208 | 115 | 187 | 32 | 137 | 98 | 53 | 65 |

- The historical family denominator is 223. Global B and C got 122 and 24 of 208 labelled historical records. On additions alone, G07 family B got 38 versus global B's 53.
- Adaptive retained every kingfisher by family but only three by genus. For owls, the family gate left B unchanged. On quails the Adaptive family B hits were four of five Rain Quail, three of four Barred Buttonquail and four of six Small Buttonquail.
- Adaptive missed all paradise-flycatcher families. G07 got five families right and family B identified two species cases. No family method got a Paradoxornithidae Top-1. That gate lost every global B success in this group.

## Local replay and exports

Run at repository root with existing private inputs and the AI environment. The first command rebuilds the inventory from the live directory, verifies source hashes and writes reusable vectors. To replay the frozen R09 snapshot without rediscovery, start with Node. Keep the private output directory intact.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/r09.py
node scripts/evaluate-r09.mjs
tools/ai/.venv/Scripts/python.exe -B tools/ai/r09_report.py
```

All exports reside under ignored `tools/ai/outputs/r09/private/`. The inventory, overlaps and unresolved CSVs document provenance. Use the pipe-separated subsets field in cases.csv, taxonomy-cases.csv, failures.csv and corrections-regressions.csv to select one cohort before counting. The same hash can occur in several collection or historical rows. Delta B/C values +1, −1 and 0 mean correction, regression and unchanged correctness within the specified population.

summary.csv and summary.json give every species configuration. Filter on population (full or matched) and subset. A /covered suffix limits truth to targets with C evidence independently of the population setting. Rates are fractions. Macro averages weight each represented species equally. Retention counts target UUID membership before missing scores. Coverage is total covered slots divided by total retained slots. Empty results count as misses, including in MRR. taxonomy.csv, byFamily.csv and byGenus.csv report independent levels. bySpecies.csv gives the final breakdown. candidate-retention.csv reports all safety gates. Raw orders and cached queries remain private. No production settings changed.
