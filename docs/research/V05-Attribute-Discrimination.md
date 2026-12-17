# V05 — Individual visual characteristic discrimination

**Some contrasts carried signal, but grouping them failed as a species classifier.** In 49 held-out files, red versus dark bills separated in both directions and blue versus green backs separated in a small, uneven sample. Plain wings won every held-out wing-pattern comparison. The best-scoring V05 branch was juvenile in all 49 files for every representation. No V05 first choice was correct. Keep these outcomes separate from the hybrid and taxonomy experiments in the [master scorecard](AI-A03.1-One-Shot-Recognition.md#master-research-scorecard).

## Frozen inputs and independence

Used the [review editor](AI-A06.2A-Characteristic-Editor.md) backup with SHA-256 `cfe4afc3c6f84a3c70432aed3669798ba48d553ea430e65eb920a8d42621e17a`. Both available local exports were byte-identical. The matching expanded V02 overlay has SHA-256 `919970afbf444662f967b68ceec2a490850c39fda09ff0afec002620a5c90c3f`. V02 below means this overlay on the original six, with the same 28 eligible UUIDs as V05. Two reviewed but unsupported taxa remain excluded under the existing policy. Only approved appearance text was used. Notes, draft histories, taxonomy, original and refined V02, reference vectors, weights and previous runs were left intact.

Reused the verified inventory-2 image cache, AI-A04.2 populations and frozen five-shot selection. The 49 target files, 111 other files and 30 reference files have 190 distinct digests. All 90 scored source files matched their frozen hashes in a separate local check.

- **Held** includes 49 files disjoint from the 30 references. These are file holdouts only. Repeated encounters, shared screenshot sources and prior research exposure remain possible. See the [split review](AI-A03.1-One-Shot-Recognition.md#frozen-dataset-review). No claim of independent biological encounters or description provenance.
- **Controls** include 11 of the 111 other files with a covered target. All 11 have identical copies in the owner photo inventory quarantined by the original split. They are separate from the five-shot references and reported separately from the 49. The other 100 have no target embedding. They retain their identities in inputs.json and have no characteristic rank.
- **Reference overlap** replays the actual 30 five-shot files as diagnostic queries. No reference embedding enters any scoring formula. No reserve or excluded file was moved into evaluation.

All priority UUIDs have text. White-throated, Collared, Black-capped and Ruddy Kingfishers, Dusky Broadbill and Eared Pitta have no frozen query examples. They compete as candidates. There is no photo accuracy estimate for them. Other controls include Black-backed Dwarf-Kingfisher, Chestnut-headed Partridge and Common Kingfisher.

## Method

`v05-spans.json` indexes the pinned backup by UUID and appearance. A tag followed by zero-based, end-exclusive word ranges selects a phrase from the lowercased appearance sentences. Comma-separated ranges allow selection from coordinated clauses. The extraction keeps the source words and uses a subset of the facts. It does not copy personal notes or source documents into Git. The first letter of a two-letter tag specifies the region. A lone b denotes both bill feature and bill region. Other lone tags are whole-body features. The last letter specifies the feature.

- V05-A averages phrase cosines in each visual feature group, then averages available groups. c denotes colour and distribution, p markings, s proportions and shape, b bill shape or colour.
- V05-B uses h head/face, u throat/breast/belly, w back/wings, b bill, t tail/legs. Whole-body observations without an assigned region supply no regional evidence.
- V05-C uses the same groups. For a region, compute Σ(q × cosine) / Σq over its phrases. Equal uses q = 1. Colour dominant uses q = 3 for c-tagged phrases and 1 otherwise. Bill and pattern phrases keep their own feature tags even if they include colour. For the final score use Σ(weight × region score) / Σweight over present regions. The replay uses all five weights at 1. The UI allows 0–10 independently. All zero or no usable evidence gives an unavailable score and rank. Equal reproduces B exactly, asserted per case.

General is its own branch. Male and female each inherit general evidence separately. Juvenile stands alone. Take the highest complete branch score per UUID. There is no mixing of the best parts of incompatible appearances. This is an experimental aggregation choice, not a sex or age determination. Rank all scored species by descending cosine-derived score with UUID ties. No taxonomy score, shortlist, image reference score, learned threshold or hybrid adjustment participates. V02 uses the existing pooled text vector directly. Family is joined through the master genus and family UUIDs.

The local pinned BioCLIP 2 FP32 text encoder produced 257 unique unit vectors of 768 components for 276 assigned phrases with reuse and the direct probe pairs. Template `A photo of a bird. {phrase}.` uses no species name. The actual tokenizer IDs including boundaries matched untruncated IDs for every prompt, 10–23 of 77 tokens, no splitting. Image and text vectors are unit length. Their dot product measures whole-image similarity. Group labels describe text only. No spatial coordinates, segmentations or localization are inferred.

**Owner review flags.** Region and feature tags are provisional. Check upperparts → back/wings, nape and collar → head, rump → back, undertail → tail, combined face/throat wording, bill colour versus shape, and colour-bearing markings classified as patterns. Broad or relative fragments such as “darker bill” have little context. Some source facts depend on flight, pose or geography. No visibility is assumed from those statements. Review extracted phrases and raw spans in the local package before reuse. The original text remains available in the editor. A preliminary run had omitted the letter V in an owl marking and stripped commas. The reported run corrected extraction before final replay. Neither scores nor weights were tuned.

## Direct probes

Before scoring, inspected local central-square previews at 120 pixels and marked only provisional visible alternatives. The replay script records left and right IDs against the frozen sheet and B-prefixed control IDs. The RAW preview for reference #5 could not be read in the sheet. Its cached species score remains and its probe labels are unknown. Unlisted, mixed, obscured, ambiguous or unavailable traits have null side and margin. No unlisted frame is a negative example. Competing prompts are hypotheses, never new species records. Check all labels with the owner, especially shade boundaries, shadow, pale underparts, small masks and bands. These are analyst annotations, not verified field labels.

Wins require a strictly positive difference between the visible and alternative prompt cosine. Means are signed differences. Each cell is wins / visible observations and mean margin. No probability interpretation applies.

| Left / right | Held | Reference overlap | Held left wins / n | Held right wins / n |
|---|---:|---:|---:|---:|
| Black / chestnut-brown head | — | — | — | — |
| Blue / reddish-brown wings | 8/19 −0.01468 | 2/10 −0.02218 | 6/17 | 2/2 |
| Green / blue back | 10/10 +0.02303 | 8/9 +0.01730 | 3/3 | 7/7 |
| Broad pink / long pointed red bill | 2/4 +0.03470 | 6/6 +0.04701 | — | 2/4 |
| Barred / plain belly | 3/8 −0.00826 | 4/11 −0.00874 | 0/2 | 3/6 |
| Red / dark bill | 29/33 +0.03423 | 13/19 +0.03053 | 14/15 | 15/18 |
| Barred / plain wings | 10/17 +0.01438 | 4/5 +0.02576 | 0/7 | 10/10 |
| Black eye stripe / plain face | 0/17 −0.06670 | 0/10 −0.07673 | 0/17 | — |

Controls have one scored blue-back observation, 0/1 with −0.00336. All other control comparisons are unlabelled. Head prompts were scored but no clear full-head contrast was labelled. One-sided pairs cannot establish discrimination in both directions. Back colour may track species or scenery. Several observations share the same photos and encounter. Prompt preference, bird size, non-bird context and viewpoint remain confounded.

## Characteristic-only ranking

The [scorecard](AI-A03.1-One-Shot-Recognition.md#master-research-scorecard) reports all populations. Here each cell is Top-1 / Top-3 / Top-5 hit counts. Equal C matches B.

| Held species | n | Expanded V02 | A | B | C colour |
|---|---:|---:|---:|---:|---:|
| Black-backed Dwarf-Kingfisher | 5 | 3/5/5 | 0/2/5 | 0/4/4 | 0/1/4 |
| Banded Kingfisher | 14 | 14/14/14 | 0/0/10 | 0/3/7 | 0/3/8 |
| Stork-billed Kingfisher | 4 | 0/4/4 | 0/0/0 | 0/0/0 | 0/0/0 |
| Blue Pitta | 15 | 15/15/15 | 0/0/0 | 0/0/0 | 0/0/0 |
| Bar-bellied Pitta | 7 | 4/7/7 | 0/0/0 | 0/0/0 | 0/0/0 |
| Fairy Pitta | 4 | 0/4/4 | 0/0/0 | 0/0/0 | 0/0/0 |

A selected the Red-billed Scimitar-Babbler juvenile branch in 40 of 49 cases. B and both C configurations selected Collared Babbler juvenile in 21 and Dusky Broadbill juvenile in 14. Sparse branches can win on a single generic phrase while fuller descriptions average many terms. This failure does not isolate knowledge quality. V02 also retains richer context and taxon words. The result supports limited pairwise signal under these prompts, with no evidence of improved species ranking or localized recognition. No generalization to Cambodian birds or production accuracy is justified.

## Reproduction

Use the existing isolated environment and private fixtures. The delivered run is `tools/ai/outputs/v05/run-2`. Use a fresh name to reproduce without overwriting results.

```powershell
Set-Location D:\birtnet
$env:V05_BACKUP = "$HOME\Downloads\birdnet-traits.json"
.\tools\ai\.venv\Scripts\python.exe -B tools/ai/v05.py $env:V05_BACKUP replay-1
node --experimental-strip-types scripts/check-v05.mjs tools/ai/outputs/v05/replay-1
npm test -- tests/attributes.test.ts tests/research.test.ts tests/traitDrafts.test.ts
npm run lint
npm run typecheck
node scripts/check-research.mjs
npm run dev -- --host 127.0.0.1
```

The browser check uses the delivered run-2 file and a disposable Chrome profile. The replay and browser pin the exact package digest. Different numerical environments may require deliberate parity review. Never bypass the pin for a different backup.

1. In the local Research workspace, use the matching saved review and activate its [expanded V02 package](AI-A06.2A-Characteristic-Editor.md). Do not overwrite newer revisions. Use a disposable profile if the current snapshot differs.
2. Open **V05 · Attribute comparison** and load the local run-2 `v05.json`. Identify once. Explore representations, inspect ranked species, compare alternatives, adjust region weights and enter the expected species for its rank. The panel is independent of the normal method. Changing datasets hides incompatible V05 results. Return to the matching package and reopen the panel to reuse settings.
3. Export JSON to capture the V05 settings, mapping and package digests, scores by appearance and group, ranked UUIDs, selected UUID, expected rank and paired similarities. The browser has no ground-truth visibility labels. Browser results use the current query, including any applied crop. Unload V05 to omit it.

Local files are ignored. `v05.json` is 1,120,086 bytes, SHA-256 `28b9a126d462f8fc274014fdef1f81b8112cc38042c80053cca6a0f61cf301aa`. `inputs.json` contains the frozen evaluation inputs (531,381 bytes). `results.json` contains per-case rankings, visibility labels, pair scores, changes and grouped summaries (7,734,145 bytes). Keep all three and browser exports private.
