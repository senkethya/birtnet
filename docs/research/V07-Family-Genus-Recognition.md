# V07 direct family and genus-derived recognition

## Findings

G04 retrieved the right family first for 49/49 held images, 68/100 uncovered images and 3/11 controls. Direct F04 reached 46/49, 35/100 and 3/11 respectively. The held set covers only kingfishers and pittas. F01 recognized all 23 held kingfishers but assigned 19 of 26 pittas to Leiothrichidae and seven to Pycnonotidae. The 30 reference cases are reported separately as overlap checks. No reference vectors were used as evidence.

A Top-1 family gate would lose 32 of 100 uncovered targets under G04. The entire set of 16 Paradoxornithidae cases was lost, including all ten Yellow-eyed Babblers assigned to Cisticolidae. All eight Chestnut-headed Partridges in control were lost. In contrast, the correct family was present in the first five on 95/100 uncovered and 10/11 control cases. No production filtering follows from this exploratory comparison.

G04 found all nine owl families, including Oriental Bay-Owl (Tytonidae) and eight Strigidae. It missed the genus on all four Collared Owlets. F04 retrieved Tytonidae for Oriental Bay-Owl and missed all eight Strigidae. Two Collared Owlet files also occur in uncovered (#38 and #40). The nine owl results are a separate folder check with seven new hashes. The 15 Kingfishers have numeric filenames without reliable species labels. Their expected family comes from the folder. No genus or species retention is reported for them. No pooled estimate across partitions is appropriate.

## Protocol

The local V07 files bind to catalogue 0.2.2 by SHA-256. Taxon UUIDs, order, family links and membership were checked against the master. Each prompt is one comma-and-space separated string in source order. Repeated fields are removed, preserving their first occurrence. The F series uses the primary commonGroup only where specified. G04 includes all commonGroups for each genus, including all 27 multi-group genera. No label-dependent selection or prompt averaging.

| Method | Fields | Tokens including start and end |
|---|---|---:|
| F01 | Family | 4–8 |
| F02 | Common family group | 3–12 |
| F03 | Family, common group | 7–17 |
| F04 | Order, family, common group | 12–22 |
| G01 | Genus | 3–8 |
| G02 | Family, genus | 7–14 |
| G03 | Family, family context, genus | 9–21 |
| G04 | Order, family, family context, genus common groups, genus | 14–34 |

The pinned BioCLIP 2 FP32 text encoder and actual tokenizer accepted 1,780 assignments (1,779 distinct prompts) within the 77-token context. F02 shares “babbler” between Timaliidae and Pellorneidae. Equal scores are ordered by family name then UUID. No Top-1 ties occurred. One F02 tie crossed the Top-5 boundary on uncovered, whose expected families include neither tied family.

Each query uses one cached 768-dimensional image vector. Frozen queries reuse the V05 input cache and the existing hash-matched control cache. External queries use the validated INT8 ONNX encoder on full-frame EXIF-oriented RGB with bicubic fit and neutral padding at 224×224, as in the earlier Kingfisher check. The earlier export stored scores only. The two shared hashes retain their respective preprocessing paths. Folder and frozen scores can therefore differ. The interactive workspace uses its existing query embedding, including any manual crop.

Each F score is the dot product of normalized image and family vectors. Each G score is the maximum independent genus cosine in that catalogue family. All 352 genera compete, including 19 without a default-eligible species. All 93 families have eligible members. Signed margin is the expected family score minus the best competing family score. The export also reports first minus second. Raw cosines do not estimate probabilities.

## Results

Hits use each section's photograph count as denominator. For species-labelled sections every target is eligible, so Top-1 family accuracy also equals correct-species retention. Candidate counts include all default-eligible members of the winning family, even when the prediction was wrong. A dash means inapplicable or unknown.

### held (49)

| Variant | Family hits 1 / 3 / 5 | Top-1 | Genus hits 1 / 3 / 5 | Mean correct cosine | Mean margin | Mean species kept |
|---|---:|---:|---:|---:|---:|---:|
| F01 | 23 / 23 / 23 | 46.9% | — | 0.4494 | -0.0889 | 10.43 |
| F02 | 28 / 34 / 39 | 57.1% | — | 0.5459 | 0.0167 | 6.98 |
| F03 | 32 / 42 / 48 | 65.3% | — | 0.5981 | 0.0243 | 6.90 |
| F04 | 46 / 49 / 49 | 93.9% | — | 0.6102 | 0.0436 | 8.12 |
| G01 | 36 / 48 / 49 | 73.5% | 8 / 28 / 30 | 0.5794 | 0.0318 | 13.10 |
| G02 | 35 / 49 / 49 | 71.4% | 8 / 12 / 23 | 0.6402 | 0.0256 | 9.88 |
| G03 | 45 / 49 / 49 | 91.8% | 26 / 37 / 40 | 0.6248 | 0.0332 | 8.24 |
| G04 | 49 / 49 / 49 | 100.0% | 28 / 46 / 48 | 0.6331 | 0.0487 | 8.41 |

### uncovered (100)

| Variant | Family hits 1 / 3 / 5 | Top-1 | Genus hits 1 / 3 / 5 | Mean correct cosine | Mean margin | Mean species kept |
|---|---:|---:|---:|---:|---:|---:|
| F01 | 8 / 13 / 16 | 8.0% | — | 0.4264 | -0.1119 | 10.65 |
| F02 | 41 / 50 / 55 | 41.0% | — | 0.5024 | -0.0590 | 7.31 |
| F03 | 33 / 53 / 59 | 33.0% | — | 0.5689 | -0.0220 | 7.93 |
| F04 | 35 / 58 / 70 | 35.0% | — | 0.5847 | -0.0111 | 8.26 |
| G01 | 40 / 57 / 62 | 40.0% | 22 / 33 / 36 | 0.5233 | -0.0274 | 16.95 |
| G02 | 61 / 69 / 76 | 61.0% | 38 / 42 / 45 | 0.6111 | -0.0018 | 17.84 |
| G03 | 63 / 78 / 93 | 63.0% | 35 / 52 / 57 | 0.6177 | 0.0132 | 13.00 |
| G04 | 68 / 91 / 95 | 68.0% | 41 / 55 / 69 | 0.6327 | 0.0213 | 13.61 |

### control (11)

| Variant | Family hits 1 / 3 / 5 | Top-1 | Genus hits 1 / 3 / 5 | Mean correct cosine | Mean margin | Mean species kept |
|---|---:|---:|---:|---:|---:|---:|
| F01 | 3 / 3 / 3 | 27.3% | — | 0.4210 | -0.1052 | 8.73 |
| F02 | 4 / 7 / 9 | 36.4% | — | 0.5035 | -0.0102 | 8.36 |
| F03 | 3 / 3 / 3 | 27.3% | — | 0.5256 | -0.0424 | 7.18 |
| F04 | 3 / 3 / 3 | 27.3% | — | 0.5546 | -0.0230 | 4.00 |
| G01 | 3 / 3 / 7 | 27.3% | 0 / 0 / 0 | 0.5118 | -0.0304 | 26.82 |
| G02 | 3 / 7 / 10 | 27.3% | 0 / 1 / 1 | 0.5938 | 0.0026 | 8.64 |
| G03 | 3 / 3 / 6 | 27.3% | 0 / 2 / 2 | 0.5789 | -0.0143 | 7.27 |
| G04 | 3 / 9 / 10 | 27.3% | 1 / 7 / 10 | 0.6013 | 0.0135 | 4.91 |

### reference (30)

| Variant | Family hits 1 / 3 / 5 | Top-1 | Genus hits 1 / 3 / 5 | Mean correct cosine | Mean margin | Mean species kept |
|---|---:|---:|---:|---:|---:|---:|
| F01 | 14 / 15 / 15 | 46.7% | — | 0.4566 | -0.0818 | 10.43 |
| F02 | 15 / 21 / 22 | 50.0% | — | 0.5446 | 0.0093 | 6.57 |
| F03 | 22 / 26 / 27 | 73.3% | — | 0.5972 | 0.0258 | 7.37 |
| F04 | 26 / 27 / 28 | 86.7% | — | 0.6114 | 0.0385 | 7.90 |
| G01 | 24 / 30 / 30 | 80.0% | 10 / 20 / 20 | 0.5868 | 0.0371 | 11.30 |
| G02 | 27 / 30 / 30 | 90.0% | 10 / 15 / 18 | 0.6502 | 0.0391 | 9.17 |
| G03 | 25 / 29 / 29 | 83.3% | 15 / 20 / 20 | 0.6309 | 0.0420 | 8.53 |
| G04 | 26 / 30 / 30 | 86.7% | 17 / 26 / 27 | 0.6405 | 0.0487 | 8.30 |

### Kingfishers (15)

| Variant | Family hits 1 / 3 / 5 | Top-1 | Genus hits 1 / 3 / 5 | Mean correct cosine | Mean margin | Mean species kept |
|---|---:|---:|---:|---:|---:|---:|
| F01 | 15 / 15 / 15 | 100.0% | — | 0.5556 | 0.0427 | 10.00 |
| F02 | 4 / 9 / 13 | 26.7% | — | 0.5174 | -0.0138 | 6.60 |
| F03 | 7 / 14 / 15 | 46.7% | — | 0.5839 | 0.0094 | 7.20 |
| F04 | 14 / 15 / 15 | 93.3% | — | 0.6219 | 0.0429 | 9.67 |
| G01 | 9 / 15 / 15 | 60.0% | — | 0.5788 | 0.0115 | 17.20 |
| G02 | 15 / 15 / 15 | 100.0% | — | 0.6679 | 0.0723 | 10.00 |
| G03 | 14 / 15 / 15 | 93.3% | — | 0.6351 | 0.0506 | 10.47 |
| G04 | 15 / 15 / 15 | 100.0% | — | 0.6620 | 0.0664 | 10.00 |

### owls (9)

| Variant | Family hits 1 / 3 / 5 | Top-1 | Genus hits 1 / 3 / 5 | Mean correct cosine | Mean margin | Mean species kept |
|---|---:|---:|---:|---:|---:|---:|
| F01 | 0 / 1 / 1 | 0.0% | — | 0.2926 | -0.2535 | 10.00 |
| F02 | 1 / 1 / 1 | 11.1% | — | 0.4545 | -0.0816 | 2.11 |
| F03 | 1 / 1 / 1 | 11.1% | — | 0.4658 | -0.1129 | 5.78 |
| F04 | 1 / 1 / 1 | 11.1% | — | 0.5277 | -0.0490 | 6.00 |
| G01 | 7 / 9 / 9 | 77.8% | 3 / 4 / 4 | 0.5891 | 0.0353 | 18.89 |
| G02 | 7 / 8 / 8 | 77.8% | 3 / 4 / 4 | 0.6345 | 0.0215 | 10.89 |
| G03 | 7 / 8 / 8 | 77.8% | 3 / 4 / 4 | 0.5967 | 0.0097 | 11.67 |
| G04 | 9 / 9 / 9 | 100.0% | 5 / 5 / 5 | 0.6460 | 0.0519 | 12.67 |

## Genus-count bias

There are 37 families with one genus, 36 with two to five and 20 with six to 24. Under an exchangeable continuous-score null, a family with 24 genera has 24/352 (6.82%) chance of winning by maximum versus 1/352 (0.28%) for a singleton. Direct scoring gives each family one opportunity. Real scores are correlated, so the null is only a diagnostic.

Observed false wins below are divided by all negative family–photo pairs in each size band. Each photograph contributes 92 negative pairs. F04 provides a direct comparison on the same families.

| Partition | Method | 1 genus | 2–5 genera | 6–24 genera |
|---|---|---:|---:|---:|
| held | F04 | 1/1813 | 2/1738 | 0/957 |
| held | G04 | 0/1813 | 0/1738 | 0/957 |
| uncovered | F04 | 11/3675 | 53/3561 | 1/1964 |
| uncovered | G04 | 0/3675 | 29/3561 | 3/1964 |
| control | F04 | 8/407 | 0/396 | 0/209 |
| control | G04 | 6/407 | 2/396 | 0/209 |
| reference | F04 | 2/1110 | 2/1065 | 0/585 |
| reference | G04 | 0/1110 | 3/1065 | 1/585 |
| Kingfishers | F04 | 0/555 | 1/540 | 0/285 |
| Kingfishers | G04 | 0/555 | 0/540 | 0/285 |
| owls | F04 | 1/333 | 7/323 | 0/172 |
| owls | G04 | 0/333 | 0/323 | 0/172 |

The largest families did not consistently dominate false wins. G04 false wins on uncovered were concentrated among families with 2–5 genera. Image composition and vocabulary confound the count effect. The comparison cannot establish an unbiased maximum or justify a correction.

## Local execution and outputs

From the repository root with existing private vocabularies, frozen caches, original folders, staged assets and AI environment, run the first command once for fresh assets. Existing files are protected against overwrite. For another replay use only the second command with a fresh directory name.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/v07.py images text
node scripts/evaluate-v07.mjs run-2
npm run dev
```

Open AI Research, identify a photo and expand **V07 · Family and genus recognition**. Choose a representation. G methods show independent genus rankings and family maxima with the winning genus prompt. Family selection defaults to the winner. Click a family or use Select top family. Sorting changes display order only. C is the active characteristic score and B is the original BioCLIP species score. Missing data appears as a dash. Neither affects family retrieval. Copy Results exports Markdown and Export V07 JSON saves the current view without photos.

The ignored directory `tools/ai/outputs/v07/private/` holds the generated bundle, queries and separate external cache. The initial replay is in `run-1/`. Summary CSV and JSON contain all cutoffs. Cases include target IDs, hash, rank, margin, predicted family, genus rank, retention and candidate count. Per-family and per-species CSVs retain partition and method. Confusion rows are observed true families and columns are all 93 predictions. Bias, coverage, overlaps and prompts are separate CSVs. Partition JSON files preserve complete rankings in photo-hash order. No private files are needed by production.
