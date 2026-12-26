# R11 · Adaptive taxonomic candidate reduction

**Manual-only retained the most targets with three families, 261/306 (85.3%).** Priority-expanded kept 258, losing 14 targets that manual-only kept and recovering 11 it missed. Its lists were also larger on average (32.88 versus 31.33). Priority-expanded led for one or two families and at all three genus cutoffs. Even its three-genus gate excluded 102 eligible targets. These measurements end at candidate retrieval.

## Frozen inputs and protocol

The R10 image cache contained 311 unique hashes. Five Rufous-tailed Robin photographs were evaluated separately because their species is outside the eligible population. All eligible tables use the same 306 images. Each trial independently scores 352 genera, then ranks 93 families by the maximum member-genus score. Retain every eligible member of the first K taxa from the 623 eligible species. Labels are used only after selection. No species scoring, reference evidence, tuning or new image inference.

The supplied V08-characteristics-450-species-R11.json has the same 450 species records as the previous input. Only recognitionProfiles was used for scoring. Source SHA-256 is `fb15d6869fb6dee181670c65acf87ff6d225e1ad5fc0c6c6b58ae2adf072c5d2`. The BioCLIP 2 revision is `2957b322090f9cb17ae72c71981c7218a28d81e0`.

- R10 Adaptive uses G06 for Coturnix and Turnix and exact G04 elsewhere. R10 Adaptive+description adds the frozen Terpsiphone prompt.
- V07.2-adaptive-profiles-draft-2-R11 keeps both G06 overrides. Manual-only selects six custom genera and 344 exact G04 defaults. Priority-expanded selects 15 custom genera and 335 exact G04 defaults.
- The importer follows the named UUID lists, resolves taxonomic identities separately from prompt fields and preserves field order, repetitions and nonempty values. All 15 strings matched expectedPrompt in Python and TypeScript. Eumyias reused V07 G02 and Terpsiphone reused R10. Only 13 new prompts were encoded. Token counts including boundary tokens were 9–32 of 77. None of the 1,992 optional variants were activated or encoded as trials.

## How to read the tables

All, retained only and lost only each show **mean species remaining / median remaining / unrelated species eliminated**. Unrelated means outside the correct family. Percentages divide eliminated unrelated candidate occurrences by all initially unrelated occurrences in that subset. A small list missing the target is a failure. Change columns count paired gains and losses against the named control at the same K.

### Family

| Method | K | Retained | Lost | All | Retained only | Lost only | vs Adaptive | vs +description | vs manual |
|---|---:|---:|---:|---|---|---|---:|---:|---:|
| Adaptive | 1 | 201 (65.7%) | 105 | 12.51 / 10 / 99.23% | 11.94 / 10 / 100.00% | 13.61 / 7 / 97.75% | +0 / −0 | +0 / −8 | +0 / −15 |
| Adaptive | 2 | 227 (74.2%) | 79 | 20.40 / 15 / 98.09% | 19.90 / 15 / 98.68% | 21.82 / 16 / 96.37% | +0 / −0 | +0 / −8 | +0 / −18 |
| Adaptive | 3 | 245 (80.1%) | 61 | 27.67 / 21 / 97.01% | 27.20 / 21 / 97.48% | 29.57 / 21 / 95.06% | +0 / −0 | +0 / −6 | +0 / −16 |
| Adaptive+description | 1 | 209 (68.3%) | 97 | 12.32 / 10 / 99.28% | 11.64 / 10 / 100.00% | 13.79 / 7 / 97.71% | +8 / −0 | +0 / −0 | +0 / −7 |
| Adaptive+description | 2 | 235 (76.8%) | 71 | 20.23 / 15 / 98.13% | 19.79 / 15 / 98.65% | 21.69 / 16 / 96.38% | +8 / −0 | +0 / −0 | +0 / −10 |
| Adaptive+description | 3 | 251 (82.0%) | 55 | 27.65 / 21 / 97.02% | 27.24 / 21 / 97.44% | 29.49 / 21 / 95.05% | +6 / −0 | +0 / −0 | +0 / −10 |
| manual-only | 1 | 216 (70.6%) | 90 | 13.17 / 10 / 99.29% | 12.56 / 10 / 100.00% | 14.66 / 7 / 97.58% | +15 / −0 | +7 / −0 | +0 / −0 |
| manual-only | 2 | 245 (80.1%) | 61 | 23.01 / 16 / 97.89% | 22.82 / 16 / 98.34% | 23.74 / 16 / 96.06% | +18 / −0 | +10 / −0 | +0 / −0 |
| manual-only | 3 | 261 (85.3%) | 45 | 31.33 / 23 / 96.63% | 31.02 / 23 / 97.00% | 33.11 / 41 / 94.47% | +16 / −0 | +10 / −0 | +0 / −0 |
| priority-expanded | 1 | 223 (72.9%) | 83 | 14.27 / 10 / 99.20% | 12.89 / 10 / 100.00% | 17.99 / 12 / 97.03% | +27 / −5 | +19 / −5 | +12 / −5 |
| priority-expanded | 2 | 246 (80.4%) | 60 | 24.28 / 16.5 / 97.73% | 24.15 / 17 / 98.17% | 24.78 / 16 / 95.89% | +29 / −10 | +21 / −10 | +12 / −11 |
| priority-expanded | 3 | 258 (84.3%) | 48 | 32.88 / 26 / 96.41% | 32.57 / 25 / 96.81% | 34.58 / 30.5 / 94.26% | +27 / −14 | +21 / −14 | +11 / −14 |

### Genus

| Method | K | Retained | Lost | All | Retained only | Lost only | vs Adaptive | vs +description | vs manual |
|---|---:|---:|---:|---|---|---|---:|---:|---:|
| Adaptive | 1 | 108 (35.3%) | 198 | 2.14 / 1 / 99.90% | 2.95 / 3 / 100.00% | 1.70 / 1 / 99.84% | +0 / −0 | +0 / −8 | +0 / −18 |
| Adaptive | 2 | 159 (52.0%) | 147 | 4.01 / 3 / 99.78% | 4.87 / 4 / 99.92% | 3.07 / 2 / 99.61% | +0 / −0 | +0 / −8 | +1 / −20 |
| Adaptive | 3 | 178 (58.2%) | 128 | 5.48 / 5 / 99.62% | 6.16 / 6 / 99.79% | 4.55 / 4 / 99.38% | +0 / −0 | +0 / −7 | +0 / −19 |
| Adaptive+description | 1 | 116 (37.9%) | 190 | 2.13 / 1 / 99.91% | 2.96 / 3 / 100.00% | 1.63 / 1 / 99.86% | +8 / −0 | +0 / −0 | +0 / −10 |
| Adaptive+description | 2 | 167 (54.6%) | 139 | 4.06 / 3 / 99.78% | 4.92 / 4 / 99.90% | 3.03 / 2 / 99.63% | +8 / −0 | +0 / −0 | +1 / −12 |
| Adaptive+description | 3 | 185 (60.5%) | 121 | 5.53 / 5 / 99.62% | 6.16 / 6 / 99.78% | 4.56 / 4 / 99.39% | +7 / −0 | +0 / −0 | +0 / −12 |
| manual-only | 1 | 126 (41.2%) | 180 | 2.17 / 1 / 99.92% | 2.90 / 3 / 100.00% | 1.65 / 1 / 99.86% | +18 / −0 | +10 / −0 | +0 / −0 |
| manual-only | 2 | 178 (58.2%) | 128 | 4.23 / 3 / 99.77% | 5.01 / 5 / 99.89% | 3.15 / 2 / 99.62% | +20 / −1 | +12 / −1 | +0 / −0 |
| manual-only | 3 | 197 (64.4%) | 109 | 5.81 / 5 / 99.61% | 6.48 / 6 / 99.73% | 4.61 / 4 / 99.39% | +19 / −0 | +12 / −0 | +0 / −0 |
| priority-expanded | 1 | 133 (43.5%) | 173 | 2.18 / 1 / 99.92% | 2.86 / 3 / 100.00% | 1.65 / 1 / 99.86% | +28 / −3 | +20 / −3 | +10 / −3 |
| priority-expanded | 2 | 183 (59.8%) | 123 | 4.24 / 3 / 99.77% | 4.94 / 4 / 99.87% | 3.20 / 2 / 99.62% | +29 / −5 | +21 / −5 | +9 / −4 |
| priority-expanded | 3 | 204 (66.7%) | 102 | 5.87 / 5 / 99.60% | 6.47 / 6 / 99.71% | 4.67 / 4 / 99.39% | +26 / −0 | +19 / −0 | +7 / −0 |

## Where results changed

Compared with R10 Adaptive+description, the following are paired Top-1 changes. All unlisted taxa had no Top-1 changes. The CSV and JSON breakdowns include every K, unchanged groups and comparisons with both controls and manual-only.

- Manual-only gained seven Muscicapidae family hits. Genus gains were Eumyias +6, Muscicapa +3 and Monticola +1. There were no Top-1 losses.
- Priority-expanded gained Muscicapidae +9, Phasianidae +7 and Pellorneidae +3, losing five Pittidae. Genus gains were Arborophila +7, Eumyias +6, Muscicapa +3, Myophonus +2, Malacocincla +1 and Monticola +1. Hydrornis lost three.
- At Top-2, priority-expanded lost ten family hits, including seven Paradoxornithidae. Genus losses were Hydrornis −3, Turnix −1 and Monticola −1. At Top-3, family losses were Paradoxornithidae −13 and Aegithalidae −1. Top-3 genus retrieval gained 19 without a regression.

## Manual testing priorities

1. **Yellow-eyed Babbler and Black-headed Parrotbill.** Priority-expanded lost nine and four previously retained Top-3 family cases respectively. Check Chrysomma and Paradoxornis against the earlier prompts on new views. Also check Black-throated Tit, with one Top-3 family loss.
2. **Blue Pitta and Chinese Whistling-Thrush.** All five Top-1 family regressions were Blue Pittas routed to Muscicapidae. All three lost Top-1 genus hits went to Myophonus. Both available Chinese Whistling-Thrush images gained genus hits. Check this trade-off on independent images.
3. **Chestnut-headed Partridge, Verditer Flycatcher and Puff-throated Babbler.** The first gained seven Top-1 genus hits to reach 8/8. Verditer gained six but reached only 6/30. Puff-throated Babbler remained at 0/10. Include different angles, sexes and age classes where known.
4. Include Barred Buttonquail, White-throated Rock-Thrush and Banded Kingfisher to investigate Top-2 losses. Cyornis, Niltava and Suthora had no eligible labelled positives. Their correct-target retention is unknown.

Results are exploratory. Previously inspected photographs, unequal species counts and possible encounter overlap limit generalization. No winning method was activated.

## Reproduce locally

From the repository root with the existing R10 private files and Python environment:

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/r11.py
node scripts/evaluate-r11.mjs
tools/ai/.venv/Scripts/python.exe -B tools/ai/r11_report.py
```

Open the development Research workspace and check **R11 priority-expanded** in Family or Genus. Choose it as the active retrieval method to inspect its candidates. Existing defaults remain unchanged. Only the compact private profile package is served through the loopback development route.

Ignored outputs under `tools/ai/outputs/r11/private/` include r11.json, cases.json, summary.json, overall.csv, byFamily.csv, byGenus.csv, bySpecies.csv, cases.csv, failures.csv, changes.csv and ineligible.csv. Match a case by hash, level, method and K. Selected names are pipe-separated. The baseline, description and manual columns are paired retention deltas (+1 gained, −1 lost, 0 unchanged). Failure rows count decisions, not distinct photographs.

The replay checks all 2,488 R10 Top-1 and Top-3 decisions and verifies priority-expanded ranking and score parity with the Research UI for every cached vector. Top-2 was computed from the same full rankings.
