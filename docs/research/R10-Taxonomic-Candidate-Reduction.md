# R10 · Taxonomic candidate reduction

**G07 retained the most eligible targets at Top-1.** Its family gate preserved 214/306, losing 92. Its genus gate preserved 139/306, losing 167. G07 orders the prompt as order, family, genus, then genus group terms. These are retrieval outcomes only. No final species scores were computed.

**Top-3 families gave the highest retention.** Adaptive+description and G07 each preserved 251/306 (82.0%), losing 55. Each rescued 20 photos missed by the other. Across all queries they kept 27.65 and 32.89 candidates on average, respectively. On successful queries alone, Adaptive+description kept 27.24 (median 21), removing 595.76 of 623 (95.63%) on average. G07 kept 33.06 (median 27), removing 589.94 (94.69%). Reducing the list while losing the target counts as a failure.

## Inputs and interpretation

- The recursive scan found 363 photo paths in species folders, including nested collections. SHA-256 deduplication left 311 photos with unambiguous folder labels, 64 species, 54 genera and 32 families. No additions, removals or relabelled hashes relative to R09. All 311 image embeddings were reused, including previously prepared RAW previews. Separate encounters are not guaranteed.
- Five Rufous-tailed Robin photos have no eligible target UUID in the 623-member population. Their taxonomy results are in ineligible.csv. For example, both Adaptive variants retrieved their family on 5/5 at Top-3 but could never retain the species. They count as neither retrieval successes nor losses in the eligible tables.
- For each image the existing scorers rank all 93 families and, when available, all 352 genera independently. G methods derive family scores by the maximum within each family. F methods supply no genus scores. For K = 1 or 3, take all eligible UUIDs in any selected taxon. No cross-level filtering. On the 306 eligible targets, taxon retrieval and species retention are identical by construction.
- Unrelated means outside the labelled family. Calculate unrelated eliminations as that family's nonmembers in the 623 minus its nonmembers still present. A successful genus gate also removes some related species. Candidate counts are per image. Mean / median left covers all attempts. The two numbers in each “On hits” column are means conditioned on the target remaining.

## Family retrieval

| Profile | Top-1 retained | Lost | Mean / median left | On hits, left / unrelated removed | Top-3 retained | Lost | Mean / median left | On hits, left / unrelated removed |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| F01 | 69 (22.5%) | 237 | 10.4 / 10 | 15.2 / 607.8 | 88 (28.8%) | 218 | 27.1 / 26 | 31.1 / 591.9 |
| F02 | 104 (34.0%) | 202 | 7.1 / 5 | 8.1 / 614.9 | 140 (45.8%) | 166 | 19.7 / 18 | 19.6 / 603.4 |
| F03 | 112 (36.6%) | 194 | 7.6 / 7 | 8.0 / 615.0 | 163 (53.3%) | 143 | 23.9 / 22 | 23.3 / 599.7 |
| F04 | 143 (46.7%) | 163 | 8.9 / 7 | 9.0 / 614.0 | 182 (59.5%) | 124 | 21.1 / 20 | 21.0 / 602.0 |
| G01 | 129 (42.2%) | 177 | 16.2 / 13 | 12.9 / 610.1 | 180 (58.8%) | 126 | 53.5 / 54.5 | 56.9 / 566.1 |
| G02 | 177 (57.8%) | 129 | 16.1 / 10 | 15.8 / 607.2 | 220 (71.9%) | 86 | 38.9 / 39 | 39.0 / 584.0 |
| G03 | 181 (59.2%) | 125 | 11.9 / 10 | 11.3 / 611.7 | 220 (71.9%) | 86 | 30.1 / 26 | 29.2 / 593.8 |
| G04 | 199 (65.0%) | 107 | 12.3 / 10 | 11.8 / 611.2 | 242 (79.1%) | 64 | 27.2 / 20 | 26.9 / 596.1 |
| G05 | 202 (66.0%) | 104 | 13.6 / 10 | 11.9 / 611.1 | 243 (79.4%) | 63 | 34.0 / 27 | 33.5 / 589.5 |
| G06 | 186 (60.8%) | 120 | 13.8 / 10 | 12.6 / 610.4 | 250 (81.7%) | 56 | 34.9 / 27 | 33.9 / 589.1 |
| G07 | 214 (69.9%) | 92 | 13.4 / 10 | 12.4 / 610.6 | 251 (82.0%) | 55 | 32.9 / 27 | 33.1 / 589.9 |
| G08 | 194 (63.4%) | 112 | 15.3 / 10 | 14.5 / 608.5 | 243 (79.4%) | 63 | 36.7 / 30 | 36.8 / 586.2 |
| Adaptive | 201 (65.7%) | 105 | 12.5 / 10 | 11.9 / 611.1 | 245 (80.1%) | 61 | 27.7 / 21 | 27.2 / 595.8 |
| Adaptive+description | 209 (68.3%) | 97 | 12.3 / 10 | 11.6 / 611.4 | 251 (82.0%) | 55 | 27.6 / 21 | 27.2 / 595.8 |

## Genus retrieval

| Profile | Top-1 retained | Lost | Mean / median left | On hits, left / unrelated removed | Top-3 retained | Lost | Mean / median left | On hits, left / unrelated removed |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| G01 | 51 (16.7%) | 255 | 2.4 / 1 | 3.3 / 611.6 | 104 (34.0%) | 202 | 7.4 / 7 | 8.4 / 608.6 |
| G02 | 88 (28.8%) | 218 | 2.0 / 1 | 3.0 / 608.4 | 114 (37.3%) | 192 | 5.2 / 5 | 6.1 / 608.6 |
| G03 | 91 (29.7%) | 215 | 2.3 / 2 | 3.4 / 615.1 | 143 (46.7%) | 163 | 6.3 / 6 | 6.7 / 612.7 |
| G04 | 106 (34.6%) | 200 | 2.2 / 1 | 3.0 / 614.0 | 174 (56.9%) | 132 | 5.5 / 5 | 6.2 / 612.1 |
| G05 | 109 (35.6%) | 197 | 2.1 / 1 | 3.0 / 613.6 | 191 (62.4%) | 115 | 5.3 / 5 | 5.7 / 610.7 |
| G06 | 102 (33.3%) | 204 | 2.0 / 1 | 2.9 / 613.2 | 176 (57.5%) | 130 | 5.3 / 5 | 6.0 / 610.8 |
| G07 | 139 (45.4%) | 167 | 2.5 / 2 | 3.1 / 612.4 | 192 (62.7%) | 114 | 5.8 / 5 | 6.1 / 609.5 |
| G08 | 111 (36.3%) | 195 | 2.0 / 1 | 2.9 / 610.9 | 165 (53.9%) | 141 | 5.4 / 5 | 6.0 / 610.3 |
| Adaptive | 108 (35.3%) | 198 | 2.1 / 1 | 3.0 / 613.7 | 178 (58.2%) | 128 | 5.5 / 5 | 6.2 / 612.0 |
| Adaptive+description | 116 (37.9%) | 190 | 2.1 / 1 | 3.0 / 614.1 | 185 (60.5%) | 121 | 5.5 / 5 | 6.2 / 612.1 |

G07 Top-3 genera kept 192/306 with 5.80 candidates on average. G05 retained one fewer with 5.26. For successful G07 Top-3 genus cases the mean was 6.10 and the median 6. The mean removed was 616.90 (99.02%), including 609.45 unrelated candidates. The 114 losses make this substantially riskier than Top-3 family retrieval.

## Paired Adaptive comparison

Frozen V07.2 Adaptive uses G06 for Coturnix and Turnix and exact G04 for all other genera. The separate experiment changes only Terpsiphone, from `Passeriformes, Monarchidae, monarch, paradise-flycatcher, paradise-flycatcher, Terpsiphone` to `Monarchidae, Terpsiphone, dark-crested, long-tailed` (17 tokens including boundary tokens, limit 77). No family-wide override. The new prompt changes vocabulary and structure together, so gains cannot be attributed to the adjectives alone.

- On 11 Terpsiphone photos, Top-1 family and genus retention each rose from 0 to 8 (5/7 Blyth's and 3/4 Black Paradise-Flycatchers). Top-3 family rose from 3 to 9 and Top-3 genus from 2 to 9.
- All gains were in Terpsiphone. No previously retained target was lost by this change at either K or level. Other candidate lists can still change. These are exploratory observations on previously inspected photos, not independent evidence of generalization.

## Reproduction and checks

From the repository root, with the existing R09 snapshot, vocabulary, V07/V07.1 packages, V08 profiles and local BioCLIP 2 checkpoint:

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/r10.py
node scripts/evaluate-r10.mjs
tools/ai/.venv/Scripts/python.exe -B tools/ai/r10_report.py
```

The script-local spec uses ordered fields order, family, genus, familyBirdType (family context), genusBirdType (group list), familyGroupDescription and genusGroupDescription. Empty values are omitted. The ordered components feed the existing adaptive prompt builder. Unconfigured probes retain their original wording. The Python tool accepts exact optional prompt strings as arguments to populate the local text cache. The default replays the supplied experiment. No new descriptions were added to shared data.

Under ignored `tools/ai/outputs/r10/private/`, dataset-inventory.csv includes the R09 historical provenance rows. Use origin=current for the rescan. images.json contains one current record per hash. cases.json and cases.csv contain 14,928 gate decisions across both K values. failures.csv lists the 6,807 eligible misses, counting methods and gates separately. adaptive-comparison.csv records paired selections and retention deltas. overall.csv, byFamily.csv, byGenus.csv, ineligible.csv and summary.json report totals and rates. Retention and retrieval rates are fractions. Eliminated percentages use 623 as denominator. Counts sum across case occurrences. Fields prefixed success_ restrict reduction metrics to retained targets, with undefined means left empty.

The replay checked all 13,684 existing method/level/K decisions against R09 taxonomic winners and ranks. Validation also checks candidate accounting, nested retention, distinct case keys, prompt ordering and the single changed probe. No species similarity, characteristic, reference or hybrid scores were used. No UI or production settings changed.
