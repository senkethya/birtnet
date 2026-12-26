# AI-A03.1 — One-shot image recognition

One reference per species improved first choices from **21 to 37 of 49** at both 75% and 100% image weight. Ten of the 16 fixes were Blue Pittas. V02 got 38 right, but fixed different photographs. These are exploratory, photo-weighted results with possible encounter leakage. No weight or reference has been validated for deployment.

## Master research scorecard

### R15.5 · [Frozen official-compatible baseline](R15.5-Recognition-Baseline.md)

R15.4 verified-only with Besra potential retains 625 recorded candidates (601 published and 24 generated). On the 300 primary R14 hashes, Top-1/3/5/10/20 hits were **254/288/293/295/295**. Available-target Top-1 was 254/295 (86.10%), MRR 0.917439. Five unavailable targets, 21 review cases and one unresolved label are tracked separately. Of 41 available-target misses, 34 remained in Top-3 and 39 in Top-5. These are ceilings before any assistance. No production activation.

### R09 · [Hierarchical recognition evaluation](R09-Hierarchical-Recognition-Evaluation.md)

Global B got **186/311** current unique labelled photos right. G07 family B got **150/311** (four corrections, 40 regressions). G07 genus C got **66/311** versus global C **32/311**, with only one scorable candidate in 36 of those 66 wins. Among 97 additions global B got 53 right and G07 family B got 38. The final inventory has no conflicting labels. These overlapping research cohorts do not establish deployment accuracy.

### V07.1 · [Taxonomic prompt optimization](V07.1-Taxonomic-Prompt-Optimization.md)

Family Top-1 correct counts by partition. Only genus methods produce genus rankings. The linked report gives both levels, candidate retention, margins and paired changes. Quails contains five Rain Quail and four Barred Buttonquail photos. Two owl hashes also occur in uncovered. These exploratory counts are separate from species identification accuracy.

| Method | Held 49 | Uncovered 100 | Covered control 11 | Reference 30 | Kingfishers 15 | Owls 9 | Quails 9 |
|---|---:|---:|---:|---:|---:|---:|---:|
| F01 | 23 | 8 | 3 | 14 | 15 | 0 | 0 |
| F02 | 28 | 41 | 4 | 15 | 4 | 1 | 0 |
| F03 | 32 | 33 | 3 | 22 | 7 | 1 | 3 |
| F04 | 46 | 35 | 3 | 26 | 14 | 1 | 4 |
| G01 | 36 | 40 | 3 | 24 | 9 | 7 | 4 |
| G02 | 35 | 61 | 3 | 27 | 15 | 7 | 4 |
| G03 | 45 | 63 | 3 | 25 | 14 | 7 | 3 |
| G04 | 49 | 68 | 3 | 26 | 15 | 9 | 4 |
| G05 | 40 | 66 | 10 | 27 | 15 | 8 | 4 |
| G06 | 39 | 63 | 4 | 25 | 14 | 8 | 7 |
| G07 | 46 | 69 | 6 | 25 | 13 | 8 | 6 |
| G08 | 35 | 67 | 3 | 27 | 15 | 8 | 5 |

G06 and G08 separated the two quail genera on 9/9 in isolation. G06 achieved 7/9 families across the full catalogue and G08 achieved 5/9. On uncovered, G07 reached 55/100 genus Top-1 versus 41/100 for G04, while family Top-5 dropped from 95 to 83. No method recovered any of the 16 Paradoxornithidae cases at rank one.

### V06.1 · [Structured morphological characteristics](V06.1-Structured-Morphology.md)

Counts out of 49 frozen held files. Across all 28 covered candidates the strongest V06 Top-1 results came entirely from Banded Kingfisher. P02 uses the original Top-20 and equal available evidence including five-shot maximum. Changes are against expanded V02 within each stage.

| Stage | Method | Top-1 | Top-3 | Top-5 | Family | Cross | Fixed | Lost |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | V02 | 36 | 49 | 49 | 49 | 0 | 0 | 0 |
| 1 | A | 0 | 17 | 19 | 27 | 22 | 0 | 36 |
| 1 | B | 0 | 16 | 18 | 26 | 23 | 0 | 36 |
| 1 | C-mean | 8 | 14 | 14 | 17 | 32 | 0 | 28 |
| 1 | C-pool | 14 | 14 | 16 | 22 | 27 | 0 | 22 |
| 1 | D-mean | 14 | 14 | 14 | 23 | 26 | 0 | 22 |
| 1 | D-pool | 14 | 14 | 17 | 26 | 23 | 0 | 22 |
| 2 | BioCLIP | 21 | 37 | 45 | 43 | 6 | — | — |
| 2 | Five | 40 | 48 | 48 | 44 | 5 | — | — |
| 2 | Fixed-V02 | 44 | 49 | 49 | 47 | 2 | 0 | 0 |
| 2 | P02-V02 | 48 | 49 | 49 | 49 | 0 | 0 | 0 |
| 2 | Fixed-A | 5 | 32 | 37 | 28 | 21 | 0 | 39 |
| 2 | P02-A | 22 | 38 | 40 | 22 | 27 | 0 | 26 |
| 2 | Fixed-B | 3 | 27 | 43 | 29 | 20 | 0 | 41 |
| 2 | P02-B | 31 | 44 | 45 | 31 | 18 | 1 | 18 |
| 2 | Fixed-C-mean | 15 | 24 | 38 | 42 | 7 | 0 | 29 |
| 2 | P02-C-mean | 2 | 4 | 7 | 2 | 47 | 0 | 46 |
| 2 | Fixed-C-pool | 20 | 27 | 42 | 42 | 7 | 0 | 24 |
| 2 | P02-C-pool | 36 | 48 | 48 | 36 | 13 | 1 | 13 |
| 2 | Fixed-D-mean | 14 | 22 | 38 | 41 | 8 | 0 | 30 |
| 2 | P02-D-mean | 10 | 16 | 24 | 10 | 39 | 0 | 38 |
| 2 | Fixed-D-pool | 15 | 37 | 46 | 39 | 10 | 0 | 29 |
| 2 | P02-D-pool | 44 | 48 | 48 | 44 | 5 | 1 | 5 |

P02 D-pool corrected #28 and lost #65, #66, #68, #70 and #71. The report separates reference overlap, duplicate controls and uncovered targets. The owner's bill comparison is a single exploratory pair. No independent generalization claim.

### V05.2 · [Controlled characteristic comparison](V05.2-Controlled-Comparison.md)

Same 49 held files and 28 candidates. Hit counts out of 49. Changes relative to expanded V02. The report includes every matched pooling comparison, the frozen colour control, coverage, winner distributions and margins.

| Configuration | Top-1 | Top-3 | Top-5 | Family | Fixed | Lost |
|---|---:|---:|---:|---:|---:|---:|
| Expanded V02 | 36 | 49 | 49 | 49 | — | — |
| Visual original mean | 0 | 2 | 15 | 1 | 0 | 36 |
| Visual original pool | 17 | 25 | 30 | 24 | 0 | 19 |
| Visual V05.2-A mean | 13 | 20 | 24 | 22 | 0 | 23 |
| Visual V05.2-A pool | 10 | 20 | 24 | 23 | 0 | 26 |
| Visual V05.2-B mean | 13 | 27 | 35 | 24 | 1 | 24 |
| Visual V05.2-B pool | 24 | 30 | 36 | 38 | 1 | 13 |
| Visual V05.2-C mean | 12 | 19 | 24 | 18 | 0 | 24 |
| Visual V05.2-C pool | 16 | 21 | 25 | 24 | 0 | 20 |
| Regional original mean | 0 | 7 | 11 | 11 | 0 | 36 |
| Regional original pool | 7 | 21 | 30 | 22 | 0 | 29 |
| Regional V05.2-A mean | 5 | 22 | 24 | 20 | 0 | 31 |
| Regional V05.2-A pool | 0 | 10 | 14 | 20 | 0 | 36 |
| Regional V05.2-B mean | 0 | 5 | 8 | 25 | 0 | 36 |
| Regional V05.2-B pool | 9 | 17 | 23 | 27 | 0 | 27 |
| Regional V05.2-C mean | 8 | 24 | 26 | 19 | 0 | 28 |
| Regional V05.2-C pool | 6 | 18 | 29 | 23 | 0 | 30 |
| Original V05-C colour | 0 | 4 | 12 | 11 | 0 | 36 |

Normalization alone recovered 17 visual first choices. Shared visual groups with pooling reached 24, with 46 male-branch wins. All 49 original visual winners used one juvenile phrase. Frozen bill tags have no region assignment. No production change.

### V05 · [Individual visual characteristics](V05-Attribute-Discrimination.md)

Characteristic-only ranking over 28 eligible species using expanded V02 and the same frozen files. Counts divided by n give accuracy. Family is Top-1. Changes compare first choices with expanded V02 within each population. Equal C and B matched exactly. No hybrid evidence participates.

| Population | n | Representation | Top-1 | Top-3 | Top-5 | Family | Cross-family errors | Fixed | Lost |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| Held files | 49 | V02 | 36 | 49 | 49 | 49 | 0 | — | — |
| Held files | 49 | V05-A | 0 | 2 | 15 | 1 | 48 | 0 | 36 |
| Held files | 49 | V05-B / C equal | 0 | 7 | 11 | 11 | 38 | 0 | 36 |
| Held files | 49 | V05-C colour | 0 | 4 | 12 | 11 | 38 | 0 | 36 |
| Covered controls | 11 | V02 | 0 | 0 | 0 | 3 | 8 | — | — |
| Covered controls | 11 | All V05 | 0 | 0 | 0 | 0 | 11 | 0 | 0 |
| Reference overlap | 30 | V02 | 16 | 28 | 30 | 30 | 0 | — | — |
| Reference overlap | 30 | V05-A | 0 | 3 | 6 | 1 | 29 | 0 | 16 |
| Reference overlap | 30 | V05-B / C equal | 0 | 4 | 7 | 9 | 21 | 0 | 16 |
| Reference overlap | 30 | V05-C colour | 0 | 2 | 7 | 9 | 21 | 0 | 16 |

The 11 controls have duplicate files in the photo inventory. The other 100 control targets lack characteristic embeddings. Held files are disjoint from the references, with uncertain encounter independence. Red versus dark bill won 29/33 visible held comparisons. All V05 held winners were juvenile branches. Exploratory whole-image evidence only.

### Historical exploratory set · 84 photos

Preserved from AI-A02.4 and AI-A02.5. This population includes photos now reserved or excluded. Compare methods only within a table.

| Architecture | Top-1 | Top-3 | Top-5 |
|---|---:|---:|---:|
| Original BioCLIP | 50.0% | 76.2% | 88.1% |
| BioCLIP + pooled characteristics | 67.9% | 83.3% | 90.5% |
| BioCLIP + combined characteristics | 76.2% | 90.5% | 94.0% |

### Frozen exploratory holdout · 49 photos across six species

Split SHA-256 `38deb42758e34c71c26a6220aac94ace76408bcebb66af7f040213755622c82a`. Keep these queries fixed in future rows. Percent weights refer to the second layer. MRR averages 1 / true rank across the complete list. Fixes and losses count first-choice changes against taxonomy. The last column counts Blue → Fairy and Fairy → Blue errors.

| Architecture | Top-1 | Top-3 | Top-5 | MRR | Fixed | Lost | Blue ↔ Fairy |
|---|---:|---:|---:|---:|---:|---:|---:|
| Original BioCLIP | 42.9% | 75.5% | 91.8% | 0.6209 | 0 | 0 | 10 / 0 |
| Combined characteristics V02 50% | 77.6% | 93.9% | 98.0% | 0.8600 | 17 | 0 | 0 / 0 |
| One-shot E01 10% | 63.3% | 89.8% | 95.9% | 0.7659 | 10 | 0 | 1 / 0 |
| One-shot E02 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 / 0 |
| One-shot E03 50% | 73.5% | 95.9% | 98.0% | 0.8433 | 15 | 0 | 0 / 0 |
| One-shot E04 75% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 |
| One-shot E05 100% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 |
| Three-shot V01 prototype 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 1 / 0 |
| Three-shot V01 prototype 25% | 69.4% | 91.8% | 98.0% | 0.8038 | 13 | 0 | 0 / 0 |
| Three-shot V01 prototype 50% | 75.5% | 95.9% | 98.0% | 0.8535 | 16 | 0 | 0 / 0 |
| Three-shot V01 prototype 75% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 |
| Three-shot V01 prototype 100% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 |
| Three-shot V02 max 10% | 63.3% | 89.8% | 95.9% | 0.7659 | 10 | 0 | 1 / 0 |
| Three-shot V02 max 25% | 73.5% | 91.8% | 98.0% | 0.8345 | 15 | 0 | 0 / 0 |
| Three-shot V02 max 50% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 |
| Three-shot V02 max 75% | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | 0 / 0 |
| Three-shot V02 max 100% | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | 0 / 0 |
| Three-shot V03 mean 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 1 / 0 |
| Three-shot V03 mean 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 / 0 |
| Three-shot V03 mean 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Three-shot V03 mean 75% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Three-shot V03 mean 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Five-shot V01 prototype 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 1 / 0 |
| Five-shot V01 prototype 25% | 71.4% | 91.8% | 98.0% | 0.8174 | 14 | 0 | 0 / 0 |
| Five-shot V01 prototype 50% | 77.6% | 95.9% | 98.0% | 0.8637 | 17 | 0 | 0 / 0 |
| Five-shot V01 prototype 75% | 77.6% | 95.9% | 98.0% | 0.8637 | 17 | 0 | 0 / 0 |
| Five-shot V01 prototype 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Five-shot V02 max 10% | 63.3% | 87.8% | 95.9% | 0.7608 | 10 | 0 | 0 / 0 |
| Five-shot V02 max 25% | 73.5% | 91.8% | 98.0% | 0.8345 | 15 | 0 | 0 / 0 |
| Five-shot V02 max 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Five-shot V02 max 75% | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Five-shot V02 max 100% | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Five-shot V03 mean 10% | 63.3% | 87.8% | 95.9% | 0.7608 | 10 | 0 | 1 / 0 |
| Five-shot V03 mean 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 / 0 |
| Five-shot V03 mean 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Five-shot V03 mean 75% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Five-shot V03 mean 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 |
| Hybrid H01-25-25 | 77.6% | 93.9% | 98.0% | 0.8610 | 17 | 0 | 0 / 0 |
| Hybrid H01-25-50 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-25-75 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-50-25 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-50-50 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-50-75 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-75-25 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-75-50 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H01-75-75 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H02-25-25 | 77.6% | 93.9% | 98.0% | 0.8610 | 17 | 0 | 0 / 0 |
| Hybrid H02-25-50 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H02-25-75 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H02-50-25 | 79.6% | 95.9% | 98.0% | 0.8763 | 18 | 0 | 0 / 0 |
| Hybrid H02-50-50 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H02-50-75 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H02-75-25 | 81.6% | 98.0% | 98.0% | 0.8960 | 19 | 0 | 0 / 0 |
| Hybrid H02-75-50 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid H02-75-75 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid J01 | 77.6% | 93.9% | 98.0% | 0.8610 | 17 | 0 | 0 / 0 |
| Hybrid J02 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid J03 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid J04 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid J05 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid J06 | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 |
| Hybrid J07 | 79.6% | 95.9% | 98.0% | 0.8773 | 18 | 0 | 0 / 0 |
| Hybrid J08 | 79.6% | 93.9% | 98.0% | 0.8702 | 18 | 0 | 0 / 0 |

[AI-A04.1](AI-A04.1-Hybrid-Enhancement.md) uses V02 characteristics and five-shot maximum. H01 applies characteristics first, H02 applies images first. Suffixes always give characteristic and image percentages respectively. J01–J08 are direct blends. The 18 matched controls reproduced their paired rows.

See [AI-A03.2](AI-A03.2-Three-Shot-Recognition.md) for the frozen three-shot choices, paired differences and per-species results.

See [AI-A03.3](AI-A03.3-Five-Shot-Recognition.md) for all five-shot selections, paired changes and per-species results.

### AI-A04.2 · Global shortlist comparison

[Study, settings and case analysis](AI-A04.2-Alternative-Evidence-Scoring.md). Each triple counts correct Top-1/3/5 predictions. The two populations are exploratory and separate. Gains and losses count changed first choices against taxonomy and against P01 at the same K and weights (W02 for P04). Passed counts covered candidates with fewer uncovered species above them. Wrong counts passes by non-target candidates for that query. False wins count wrong promoted winners, including changes between two wrong species.

#### A · 49 covered queries

| K-policy-setting | Top 1/3/5 | MRR | vs B +/− | vs fixed +/− | Passed | Wrong | False wins |
|---|---|---|---|---|---|---|---|
| baseline | 21/37/45 | 0.6209 | 0/0 | — | 0 | 0 | 0 |
| 10-P01-W01 | 38/46/48 | 0.8610 | 17/0 | 0/0 | 22 | 12 | 0 |
| 10-P01-W02 | 40/48/48 | 0.8926 | 19/0 | 0/0 | 26 | 14 | 0 |
| 10-P01-W03 | 40/48/48 | 0.8926 | 19/0 | 0/0 | 27 | 15 | 0 |
| 10-P01-W04 | 40/48/48 | 0.8926 | 19/0 | 0/0 | 25 | 13 | 0 |
| 10-P01-W05 | 40/48/48 | 0.8926 | 19/0 | 0/0 | 28 | 16 | 0 |
| 10-P02-W01 | 45/48/48 | 0.9504 | 24/0 | 7/0 | 45 | 26 | 1 |
| 10-P02-W02 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 45 | 26 | 1 |
| 10-P02-W03 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 46 | 27 | 1 |
| 10-P02-W04 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 58 | 39 | 1 |
| 10-P02-W05 | 44/48/48 | 0.9300 | 24/1 | 7/3 | 29 | 12 | 0 |
| 10-P03-W01 | 45/48/48 | 0.9504 | 24/0 | 7/0 | 89 | 70 | 1 |
| 10-P03-W02 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 89 | 70 | 1 |
| 10-P03-W03 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 89 | 70 | 1 |
| 10-P03-W04 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 89 | 70 | 1 |
| 10-P03-W05 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 89 | 70 | 1 |
| 10-P04-25 | 43/46/48 | 0.9198 | 22/0 | 6/3 | 28 | 9 | 1 |
| 10-P04-50 | 44/48/48 | 0.9402 | 23/0 | 6/2 | 32 | 13 | 1 |
| 10-P04-75 | 47/48/48 | 0.9708 | 26/0 | 7/0 | 34 | 15 | 1 |
| 20-P01-W01 | 39/47/49 | 0.8799 | 18/0 | 0/0 | 35 | 24 | 0 |
| 20-P01-W02 | 41/49/49 | 0.9116 | 20/0 | 0/0 | 38 | 25 | 0 |
| 20-P01-W03 | 40/49/49 | 0.8980 | 20/1 | 0/0 | 40 | 27 | 1 |
| 20-P01-W04 | 40/49/49 | 0.8980 | 20/1 | 0/0 | 38 | 25 | 1 |
| 20-P01-W05 | 41/49/49 | 0.9116 | 20/0 | 0/0 | 41 | 28 | 0 |
| 20-P02-W01 | 46/49/49 | 0.9694 | 25/0 | 7/0 | 58 | 38 | 1 |
| 20-P02-W02 | 48/49/49 | 0.9898 | 27/0 | 7/0 | 58 | 38 | 1 |
| 20-P02-W03 | 47/49/49 | 0.9796 | 27/1 | 7/0 | 59 | 39 | 2 |
| 20-P02-W04 | 47/49/49 | 0.9796 | 27/1 | 7/0 | 72 | 52 | 2 |
| 20-P02-W05 | 45/49/49 | 0.9490 | 25/1 | 7/3 | 37 | 19 | 0 |
| 20-P03-W01 | 46/49/49 | 0.9694 | 25/0 | 7/0 | 116 | 96 | 1 |
| 20-P03-W02 | 48/49/49 | 0.9898 | 27/0 | 7/0 | 116 | 96 | 1 |
| 20-P03-W03 | 47/49/49 | 0.9796 | 27/1 | 7/0 | 116 | 96 | 2 |
| 20-P03-W04 | 47/49/49 | 0.9796 | 27/1 | 7/0 | 116 | 96 | 2 |
| 20-P03-W05 | 48/49/49 | 0.9898 | 27/0 | 7/0 | 116 | 96 | 1 |
| 20-P04-25 | 45/47/49 | 0.9490 | 24/0 | 6/2 | 45 | 25 | 1 |
| 20-P04-50 | 45/49/49 | 0.9592 | 24/0 | 6/2 | 49 | 29 | 1 |
| 20-P04-75 | 48/49/49 | 0.9898 | 27/0 | 7/0 | 51 | 31 | 1 |

#### B · 111 other eligible queries

| K-policy-setting | Top 1/3/5 | MRR | vs B +/− | vs fixed +/− | Passed | Wrong | False wins |
|---|---|---|---|---|---|---|---|
| baseline | 71/95/100 | 0.7495 | 0/0 | — | 0 | 0 | 0 |
| 10-P01-W01 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 10-P01-W02 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 10-P01-W03 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 10-P01-W04 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 10-P01-W05 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 10-P02-W01 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 5 | 5 | 0 |
| 10-P02-W02 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 6 | 6 | 0 |
| 10-P02-W03 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 6 | 6 | 0 |
| 10-P02-W04 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 8 | 8 | 0 |
| 10-P02-W05 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 1 | 1 | 0 |
| 10-P03-W01 | 65/93/100 | 0.7158 | 0/6 | 0/6 | 13 | 13 | 8 |
| 10-P03-W02 | 65/93/100 | 0.7158 | 0/6 | 0/6 | 13 | 13 | 8 |
| 10-P03-W03 | 65/93/100 | 0.7158 | 0/6 | 0/6 | 13 | 13 | 8 |
| 10-P03-W04 | 65/93/100 | 0.7158 | 0/6 | 0/6 | 13 | 13 | 8 |
| 10-P03-W05 | 65/93/100 | 0.7158 | 0/6 | 0/6 | 13 | 13 | 8 |
| 10-P04-25 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 2 | 2 | 0 |
| 10-P04-50 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 3 | 3 | 0 |
| 10-P04-75 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 4 | 4 | 0 |
| 20-P01-W01 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 20-P01-W02 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 1 | 1 | 0 |
| 20-P01-W03 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 2 | 2 | 0 |
| 20-P01-W04 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 4 | 4 | 0 |
| 20-P01-W05 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 0 | 0 | 0 |
| 20-P02-W01 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 9 | 9 | 0 |
| 20-P02-W02 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 10 | 10 | 0 |
| 20-P02-W03 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 10 | 10 | 0 |
| 20-P02-W04 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 13 | 13 | 0 |
| 20-P02-W05 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 1 | 1 | 0 |
| 20-P03-W01 | 54/89/99 | 0.6570 | 0/17 | 0/17 | 42 | 42 | 26 |
| 20-P03-W02 | 54/89/99 | 0.6570 | 0/17 | 0/17 | 42 | 42 | 26 |
| 20-P03-W03 | 54/89/99 | 0.6570 | 0/17 | 0/17 | 42 | 42 | 26 |
| 20-P03-W04 | 54/89/99 | 0.6570 | 0/17 | 0/17 | 42 | 42 | 26 |
| 20-P03-W05 | 54/89/99 | 0.6570 | 0/17 | 0/17 | 42 | 42 | 26 |
| 20-P04-25 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 9 | 9 | 0 |
| 20-P04-50 | 71/95/100 | 0.7495 | 0/0 | 0/0 | 10 | 10 | 0 |
| 20-P04-75 | 69/95/100 | 0.7405 | 0/2 | 0/2 | 13 | 13 | 2 |

### AI-A04.3 · Cascade filtering

[Methods, per-species counts and individual decisions](AI-A04.3-Cascade-Candidate-Filtering.md). B, Five, Fixed and Global keep all 623 candidates. C01/C02 independently score images first / traits first. C03/C04 average available evidence cumulatively in those orders. F01–F05 request 10/5/2, 10/5/3, 20/10/5, 20/5/2 and 20/10/2 respectively. N{k}-{n} keeps all k through stage two and requests n at the end.

Divide survival and Top-k hits by each population size. Actual column shows the observed range of retained counts, including unresolved overflow. A dash means insufficient actual depth. Top-3/5 on oversized independent lists describe those actual lists only. MRR gives zero for removal. +/− compares first choices to taxonomy. False ↑ counts incorrect covered final survivors above original rank, including rank compression. Wins counts those reaching first. Lost list/wins counts truths removed at stage two that would have survived/won without that cut.

#### A · 49 target photos

| Setting | True label S1/2/3 | Actual S2/3 | Top 1/2/3/5 | MRR | +/− | False ↑/wins | Lost list/wins |
|---|---|---|---|---|---|---|---|
| B | 49/49/49 | 623/623 | 21/31/37/45 | 0.6209 | 0/0 | 0/0 | 0/0 |
| Five | 49/49/49 | 623/623 | 40/46/48/48 | 0.8926 | 19/0 | 23/0 | 0/0 |
| Fixed | 49/49/49 | 623/623 | 40/46/48/48 | 0.8926 | 19/0 | 24/0 | 0/0 |
| Global | 49/49/49 | 623/623 | 48/49/49/49 | 0.9898 | 27/0 | 44/1 | 0/0 |
| C01-N10-2 | 48/48/39 | 10/6–10 | 32/39/39/39 | 0.7245 | 17/6 | 18/9 | 0/0 |
| C01-F01 | 48/48/45 | 7–10/6–10 | 38/45/45/45 | 0.8469 | 18/1 | 11/2 | 0/0 |
| C01-N10-3 | 48/48/42 | 10/6–10 | 32/39/42/42 | 0.7449 | 17/6 | 24/9 | 0/0 |
| C01-F02 | 48/48/47 | 7–10/6–10 | 38/45/47/47 | 0.8605 | 18/1 | 16/2 | 0/0 |
| C01-N20-5 | 49/49/47 | 20/16–20 | 32/38/41/47 | 0.7643 | 18/7 | 40/9 | 0/0 |
| C01-F03 | 49/49/48 | 17–20/16–20 | 33/39/42/48 | 0.7847 | 18/6 | 39/8 | 0/0 |
| C01-N20-2 | 49/49/38 | 20/16–19 | 32/38/38/38 | 0.7143 | 18/7 | 23/9 | 0/0 |
| C01-F04 | 49/49/46 | 16–20/16–19 | 39/46/46/46 | 0.8673 | 19/1 | 15/2 | 0/0 |
| C01-F05 | 49/49/39 | 17–20/16–19 | 33/39/39/39 | 0.7347 | 18/6 | 22/8 | 0/0 |
| C02-N10-2 | 48/48/46 | 10/6–10 | 40/46/46/46 | 0.8776 | 19/0 | 9/0 | 0/0 |
| C02-F01 | 48/47/45 | 7–10/6–10 | 39/45/45/45 | 0.8571 | 19/1 | 11/2 | 1/1 |
| C02-N10-3 | 48/48/48 | 10/6–10 | 40/46/48/48 | 0.8912 | 19/0 | 14/0 | 0/0 |
| C02-F02 | 48/47/47 | 7–10/6–10 | 39/45/47/47 | 0.8707 | 19/1 | 18/2 | 1/1 |
| C02-N20-5 | 49/49/49 | 20/16–20 | 38/46/49/49 | 0.8776 | 18/1 | 29/3 | 0/0 |
| C02-F03 | 49/48/48 | 17–20/16–20 | 37/45/48/48 | 0.8571 | 18/2 | 30/4 | 1/1 |
| C02-N20-2 | 49/49/46 | 20/16–19 | 38/46/46/46 | 0.8571 | 18/1 | 14/3 | 0/0 |
| C02-F04 | 49/47/44 | 16–20/16–19 | 36/44/44/44 | 0.8163 | 18/3 | 16/5 | 2/2 |
| C02-F05 | 49/48/45 | 17–20/16–19 | 37/45/45/45 | 0.8367 | 18/2 | 15/4 | 1/1 |
| C03-N10-2 | 48/48/48 | 10/2 | 47/48/—/— | 0.9694 | 26/0 | 18/1 | 0/0 |
| C03-F01 | 48/48/48 | 5/2 | 47/48/—/— | 0.9694 | 26/0 | 18/1 | 0/0 |
| C03-N10-3 | 48/48/48 | 10/3 | 47/48/48/— | 0.9694 | 26/0 | 24/1 | 0/0 |
| C03-F02 | 48/48/48 | 5/3 | 47/48/48/— | 0.9694 | 26/0 | 24/1 | 0/0 |
| C03-N20-5 | 49/49/49 | 20/5 | 48/49/49/49 | 0.9898 | 27/0 | 39/1 | 0/0 |
| C03-F03 | 49/49/49 | 10/5 | 48/49/49/49 | 0.9898 | 27/0 | 39/1 | 0/0 |
| C03-N20-2 | 49/49/49 | 20/2 | 48/49/—/— | 0.9898 | 27/0 | 19/1 | 0/0 |
| C03-F04 | 49/49/49 | 5/2 | 48/49/—/— | 0.9898 | 27/0 | 19/1 | 0/0 |
| C03-F05 | 49/49/49 | 10/2 | 48/49/—/— | 0.9898 | 27/0 | 19/1 | 0/0 |
| C04-N10-2 | 48/48/48 | 10/2 | 47/48/—/— | 0.9694 | 26/0 | 18/1 | 0/0 |
| C04-F01 | 48/8/8 | 5/2 | 8/8/—/— | 0.1633 | 2/15 | 0/0 | 40/39 |
| C04-N10-3 | 48/48/48 | 10/3 | 47/48/48/— | 0.9694 | 26/0 | 24/1 | 0/0 |
| C04-F02 | 48/8/8 | 5/3 | 8/8/8/— | 0.1633 | 2/15 | 0/0 | 40/39 |
| C04-N20-5 | 49/49/49 | 20/5 | 48/49/49/49 | 0.9898 | 27/0 | 39/1 | 0/0 |
| C04-F03 | 49/27/27 | 10/5 | 27/27/27/27 | 0.5510 | 15/9 | 6/0 | 22/21 |
| C04-N20-2 | 49/49/49 | 20/2 | 48/49/—/— | 0.9898 | 27/0 | 19/1 | 0/0 |
| C04-F04 | 49/8/8 | 5/2 | 8/8/—/— | 0.1633 | 2/15 | 0/0 | 41/40 |
| C04-F05 | 49/27/27 | 10/2 | 27/27/—/— | 0.5510 | 15/9 | 3/0 | 22/21 |

#### B · 111 non-target photos

| Setting | True label S1/2/3 | Actual S2/3 | Top 1/2/3/5 | MRR | +/− | False ↑/wins | Lost list/wins |
|---|---|---|---|---|---|---|---|
| B | 111/111/111 | 623/623 | 71/87/95/100 | 0.7495 | 0/0 | 0/0 | 0/0 |
| Five | 111/111/111 | 623/623 | 71/87/95/100 | 0.7495 | 0/0 | 1/0 | 0/0 |
| Fixed | 111/111/111 | 623/623 | 71/87/95/100 | 0.7495 | 0/0 | 0/0 | 0/0 |
| Global | 111/111/111 | 623/623 | 71/87/95/100 | 0.7495 | 0/0 | 10/0 | 0/0 |
| C01-N10-2 | 102/102/102 | 10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C01-F01 | 102/102/102 | 7–10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C01-N10-3 | 102/102/102 | 10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C01-F02 | 102/102/102 | 7–10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C01-N20-5 | 103/103/103 | 20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C01-F03 | 103/103/103 | 18–20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C01-N20-2 | 103/103/103 | 20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C01-F04 | 103/103/103 | 16–20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C01-F05 | 103/103/103 | 18–20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C02-N10-2 | 102/102/102 | 10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C02-F01 | 102/102/102 | 7–10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C02-N10-3 | 102/102/102 | 10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C02-F02 | 102/102/102 | 7–10/7–10 | 71/87/95/100 | 0.7480 | 0/0 | 0/0 | 0/0 |
| C02-N20-5 | 103/103/103 | 20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C02-F03 | 103/103/103 | 18–20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C02-N20-2 | 103/103/103 | 20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C02-F04 | 103/103/103 | 16–20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C02-F05 | 103/103/103 | 18–20/16–20 | 71/87/95/100 | 0.7487 | 0/0 | 0/0 | 0/0 |
| C03-N10-2 | 102/102/87 | 10/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C03-F01 | 102/100/87 | 5/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C03-N10-3 | 102/102/95 | 10/3 | 71/87/95/— | 0.7357 | 0/0 | 1/0 | 0/0 |
| C03-F02 | 102/100/95 | 5/3 | 71/87/95/— | 0.7357 | 0/0 | 1/0 | 0/0 |
| C03-N20-5 | 103/103/100 | 20/5 | 71/87/95/100 | 0.7452 | 0/0 | 4/0 | 0/0 |
| C03-F03 | 103/102/100 | 10/5 | 71/87/95/100 | 0.7452 | 0/0 | 4/0 | 0/0 |
| C03-N20-2 | 103/103/87 | 20/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C03-F04 | 103/99/87 | 5/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C03-F05 | 103/102/87 | 10/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C04-N10-2 | 102/102/87 | 10/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C04-F01 | 102/100/87 | 5/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C04-N10-3 | 102/102/95 | 10/3 | 71/87/95/— | 0.7357 | 0/0 | 1/0 | 0/0 |
| C04-F02 | 102/100/95 | 5/3 | 71/87/95/— | 0.7357 | 0/0 | 0/0 | 0/0 |
| C04-N20-5 | 103/103/100 | 20/5 | 71/87/95/100 | 0.7452 | 0/0 | 4/0 | 0/0 |
| C04-F03 | 103/102/100 | 10/5 | 71/87/95/100 | 0.7452 | 0/0 | 0/0 | 0/0 |
| C04-N20-2 | 103/103/87 | 20/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C04-F04 | 103/100/87 | 5/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |
| C04-F05 | 103/102/87 | 10/2 | 71/87/—/— | 0.7117 | 0/0 | 0/0 | 0/0 |

### AI-A06.1 · Characteristic precision

[Experimental report](AI-A06.1-Characteristic-Precision.md). Only the three kingfisher V02 vectors changed. Hits give Top-1/3/5 counts except C03, which returns two candidates and reports Top-1/2. C ranks six covered species directly. Numeric labels are characteristic percentages for fixed Top-10 reranking. P02 uses Top-20 equal thirds. C03 uses 20 → 5 → 2. Fixed and lost compare refined first choices against the same method with original V02.

#### A · 49 covered photos

| Method | Original hits | Refined hits | MRR original → refined | Fixed / lost | True ranks changed |
|---|---|---|---|---|---|
| C | 36/49/49 | 22/45/48 | 0.8571 → 0.6741 | 3/17 | 22 |
| 25 | 34/43/47 | 31/41/48 | 0.7983 → 0.7620 | 1/4 | 7 |
| 50 | 38/46/48 | 30/40/47 | 0.8600 → 0.7382 | 0/8 | 11 |
| 75 | 37/46/48 | 28/35/44 | 0.8508 → 0.6842 | 1/10 | 15 |
| 100 | 32/42/47 | 22/31/43 | 0.7738 → 0.5932 | 2/12 | 18 |
| P02 | 48/49/49 | 42/46/48 | 0.9898 → 0.9048 | 0/6 | 6 |
| C03 | 48/49 | 42/45 | 0.9898 → 0.8878 | 0/6 | 6 |

#### B · 111 non-target photos

No true species in B has C evidence, so direct C accuracy and margins are undefined.

| Method | Original hits | Refined hits | MRR original → refined | Fixed / lost | True ranks changed |
|---|---|---|---|---|---|
| 25 | 71/95/100 | 71/95/100 | 0.7495 → 0.7495 | 0/0 | 0 |
| 50 | 71/95/100 | 71/95/100 | 0.7495 → 0.7495 | 0/0 | 0 |
| 75 | 71/95/100 | 71/95/100 | 0.7495 → 0.7495 | 0/0 | 0 |
| 100 | 71/95/100 | 71/95/100 | 0.7495 → 0.7495 | 0/0 | 0 |
| P02 | 71/95/100 | 71/95/100 | 0.7495 → 0.7495 | 0/0 | 0 |
| C03 | 71/87 | 71/87 | 0.7117 → 0.7117 | 0/0 | 0 |

### Per-species accuracy

Cells give Top-1 / Top-3 / Top-5 correct counts out of n.

| Species | n | Taxonomy | V02 | E01 | E02 | E03 | E04 | E05 |
|---|---:|---|---|---|---|---|---|---|
| Black-backed Dwarf-Kingfisher | 5 | 4/5/5 | 4/5/5 | 4/5/5 | 4/5/5 | 4/5/5 | 4/5/5 | 4/5/5 |
| Banded Kingfisher | 14 | 5/8/11 | 10/13/13 | 6/12/12 | 7/12/12 | 8/13/13 | 8/13/13 | 8/13/13 |
| Stork-billed Kingfisher | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |
| Blue Pitta | 15 | 4/14/15 | 14/15/15 | 13/15/15 | 14/15/15 | 14/15/15 | 14/15/15 | 14/15/15 |
| Bar-bellied Pitta | 7 | 0/2/6 | 2/5/7 | 0/4/7 | 0/4/7 | 2/6/7 | 3/6/7 | 3/6/7 |
| Fairy Pitta | 4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 | 4/4/4 |

Original retrieval across 623 eligible UUIDs reached 45/49 at five (91.8%), 48/49 at ten (98.0%) and 49/49 at twenty (100%). Only ten enter stage two. Banded #24 ranked 14th and stayed there. Eight further first choices were locked by uncovered winners (#0, 15, 20, 28, 51, 65, 66, 71). This caps first-choice accuracy here at 40/49. Only #31 had fewer than two covered candidates and was already correct.

- E01 corrected #18 and nine Blue Pittas. E02 added #27 and the remaining Blue → Fairy error (#56). E03 added #22, 68 and 69. E04 added #67. E05 changed two E04 shortlist orders without affecting correct ranks. No tested reranker lowered any true rank relative to taxonomy.
- V02 also fixed all ten Blue → Fairy errors, both additional Banded cases #19 and #25 that image scoring left with Stork-billed, and Bar-bellied #70. It missed #68 and #69 where E04/E05 succeeded. Banded reached 8/14 with one shot versus 10/14 with V02. Bar-bellied went from 0/7 to 3/7 versus 2/7 with V02.
- All four Stork-billed and all four Fairy first choices stayed correct throughout. The small samples and shared scenes limit conclusions about the reverse confusion direction.

### Reference separation

For diagnosis only, compare each query against all six references, including retrieval misses. Rival is the maximum among the other five, gap is correct minus rival. These means describe the six references, not margins over 623 species. Only retrieved scores enter the reranker.

| Species | Retrieved at 5/10/20 | Mean correct | Mean rival | Mean gap |
|---|---|---:|---:|---:|
| all | 45/48/49 | 0.9059 | 0.8131 | 0.0928 |
| Black-backed Dwarf-Kingfisher | 5/5/5 | 0.9282 | 0.8442 | 0.0840 |
| Banded Kingfisher | 11/13/14 | 0.8539 | 0.8044 | 0.0495 |
| Stork-billed Kingfisher | 4/4/4 | 0.9184 | 0.8156 | 0.1029 |
| Blue Pitta | 15/15/15 | 0.9482 | 0.8037 | 0.1445 |
| Bar-bellied Pitta | 6/7/7 | 0.8716 | 0.8165 | 0.0551 |
| Fairy Pitta | 4/4/4 | 0.9492 | 0.8312 | 0.1181 |

## Frozen dataset review

The local split.csv and split.json identify each source by full path and SHA-256, species UUID, name, group, role, exclusions and review flags. Indices below are zero-based in review-1 UUID order, then inventory-2 manifest order. Both inputs are pinned by digest. The split was written before computing image similarities. I chose a visible, relatively unobstructed bird with a recognizable profile from each pool by thumbnail inspection without consulting predictions for selection. No reselection followed scoring.

| Species | Pool including selected | Selected | Evaluation | Excluded |
|---|---|---:|---|---|
| Black-backed Dwarf-Kingfisher | 5–9 | 7 | 0–4 | — |
| Banded Kingfisher | 10–14 | 13 | 15–28 | — |
| Stork-billed Kingfisher | 29, 32–35 | 34 | 30–31, 36–37 | — |
| Blue Pitta | 42–47 | 43 | 38–40, 48–59 | 41 |
| Bar-bellied Pitta | 60–64 | 63 | 65–71 | — |
| Fairy Pitta | 77, 79–83 | 82 | 72, 74–76 | 73, 78 |

All 84 source hashes matched and were unique. Six selected, 26 reserves, 49 evaluation, three excluded. Removed from scoring only were the alternate edits of Fairy #74 and #79 and Blue #41 with a potentially shared rock scene. Blue #57–58 are similar frames kept together in evaluation, so correlated examples can overweight a single encounter. The Dwarf perch burst and Banded branch sequence stayed in their respective pools.

**Owner review needed.** No flagged camera sequence or visual pair crosses pool and evaluation. Stork-billed and Bar-bellied consist entirely of screenshots. Their sequence flags reflect screen capture times, so visually distinct frames were split provisionally (20 and 35 cross-links respectively). Verify originals, edit history and encounter provenance, including the Dwarf and Banded screenshots. Blue and Fairy series may share a location, individual or session despite camera number gaps. Similar scenery can raise image agreement without proving bird recognition. A reused crop can nearly reproduce its original vector. This split holds out files, with no guarantee of independent encounters or unseen data from previous studies.

## How the comparison works

Zero-shot BioCLIP uses text to represent a species. One-shot adds one labelled image as an example. The existing INT8 encoder has already mapped each photo to 768 numbers. No parameters are learned. Unit length removes magnitude, so cosine(q,v) = (q · v) / (‖q‖ ‖v‖) = q · v. Pose, background and how large the bird appears can all influence similarity. Cosines and blends are uncalibrated rankings, never probabilities.

1. AI-A02.4 recomputes B = q · taxonomy for all 623 candidates. Keep the ten highest scores in descending order.
2. For covered slots, V02 uses C = q · combined text and S = 0.5B + 0.5C. Each independent image experiment uses R = q · reference and S = (1 − w)B + wR. No characteristics enter the image blend.
3. Stably sort covered UUIDs by S within their original occupied positions. Uncovered slots and ranks below ten remain fixed. Even E05 depends on taxonomy retrieval.

```python
# q and reference are cached unit vectors
R = float(q @ reference)
w = 0.25
S = (1 - w) * B + w * R
# Scores for retrieved covered species only
final = stage.rerank(initial, taxonomy, reference_scores, w)
```

AI-A03.3 evaluated nested five-shot pools with the same queries. Several frames of one bird may add little variety. Keep image-only, characteristics-first, image-first and joint experiments separate. Two 50% blends give 0.25B + 0.25C + 0.50R with characteristics first and 0.25B + 0.50C + 0.25R with images first. Match effective coefficients and candidate access before attributing differences to order. With fixed candidates and equal coefficients, pure linear blends are identical apart from rounding. No hybrid was run.

## Local replay

From tools/ai in PowerShell, use the existing environment and unchanged local photo paths, production package, AI-A02.1 inventory-2, review-1.json, control-4 and traits-2, and AI-A02.5 run-1 V02.npz and cases.json. Use a fresh run name each time.

```powershell
./.venv/Scripts/python.exe -B a03_split.py
./.venv/Scripts/python.exe -B a03.py replay-2
./.venv/Scripts/python.exe -B -m unittest discover
```

Private outputs under `outputs/ai-a03-1/` stay ignored. The split step verifies files and rejects changed assignments. The evaluator reads the frozen split and cache without re-encoding. Each run has summary.json with counts and means, and cases.json with split digest, UUID names, selected photo records, configuration pairs (evidence type, weight) and query records. For each query, order gives original rank by one-based position, taxonomy stores B, initial is the intermediate Top-10, evidence stores C and R by UUID, and results stores combined scores, final Top-10 and true rank. Append the unchanged tail of order to recover full final rankings. Uncovered scores remain B.

## Verification

All 47 AI tests passed. Both runs reproduced control-4 ranks and Top-5 scores within 1e-12 and the prior V02 shortlist results with characteristic agreement within 1e-7. Verified cached norms and explicit cosine agreement within 1e-5, all 343 ranking records against a separate fixed-slot calculation, and identical case and summary bytes across run-1 and repeat-1. No new encoding, training, model changes or production integration.
