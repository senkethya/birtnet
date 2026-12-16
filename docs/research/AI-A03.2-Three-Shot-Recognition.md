# AI-A03.2 — Three-shot image recognition

**Three references helped on some photographs.** At 75% image weight, maximum and mean similarity each reached 38/49 first choices versus 37/49 for one-shot. They fixed different errors. The normalized prototype stayed at 37. Maximum reached 48/49 within three, one more than one-shot. These are exploratory comparisons on a reused, uneven holdout. One additional hit is 2.04 percentage points. There is no independently validated winner.

## Frozen inputs

The [master scorecard](AI-A03.1-One-Shot-Recognition.md) keeps the 84-photo history separate. All rows below use the same 49 file hashes from the original split and the same 623 eligible UUIDs. The private references.json was frozen **before** scoring, SHA-256 `82361f85e3ea363045d62628f221ce8bee260b18b3720ae5bf216ddc926f5520`. Each ordered triple starts with the original one-shot reference, then two unused reserves selected visually. No replacements followed evaluation.

| Species | Sheet indices | Reason and constraints |
|---|---|---|
| Black-backed Dwarf-Kingfisher | 7, 6, 9 | Downward bill and more frontal view within a perch burst |
| Banded Kingfisher | 13, 10, 14 | Wider scene and shaded profile within a similar branch sequence |
| Stork-billed Kingfisher | 34, 29, 35 | Spread wings and shaded rear view from screenshots |
| Blue Pitta | 43, 44, 47 | Low distant posture and frontal perch in one camera series |
| Bar-bellied Pitta | 63, 60, 64 | Brown ground view and contrasting green appearance in shade from screenshots |
| Fairy Pitta | 82, 77, 79 | Frontal stance and partly obscured profile, possibly one site |

The split preserves all previous exclusions. No shared file hashes or flagged camera sequences cross the split. Screen captures lack confirmed encounter provenance. The Blue and Fairy series may share individuals or backgrounds with queries. Three images can add pose diversity without adding independent observations. No verified photo-level male/female labels were supplied, so sex-specific performance cannot be measured. Prompt categories cannot substitute for these labels.

## Paired results

Original retrieval was 48/49 at ten. Eight wrong first choices were uncovered and fixed in place. Banded #24 stayed at rank 14. All queries count. Fixed and lost are Top-1 changes against taxonomy. The next two columns give evaluation indices gained or lost against **one-shot at the same weight**. MRR averages 1 / true rank. Confusion counts are Blue → Fairy / Fairy → Blue.

| Method | Top-1 | Top-3 | Top-5 | MRR | Fixed | Lost | Gained vs one | Lost vs one | Confusion |
|---|---:|---:|---:|---:|---:|---:|---|---|---|
| Taxonomy | 42.9% | 75.5% | 91.8% | 0.6209 | 0 | 0 | — | — | 10 / 0 |
| Text V02 50% | 77.6% | 93.9% | 98.0% | 0.8600 | 17 | 0 | — | — | 0 / 0 |
| One-shot 10% | 63.3% | 89.8% | 95.9% | 0.7659 | 10 | 0 | — | — | 1 / 0 |
| One-shot 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | — | — | 0 / 0 |
| One-shot 50% | 73.5% | 95.9% | 98.0% | 0.8433 | 15 | 0 | — | — | 0 / 0 |
| One-shot 75% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | — | — | 0 / 0 |
| One-shot 100% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | — | — | 0 / 0 |
| V01 prototype 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 27 | 0 | 1 / 0 |
| V01 prototype 25% | 69.4% | 91.8% | 98.0% | 0.8038 | 13 | 0 | 22 | 0 | 0 / 0 |
| V01 prototype 50% | 75.5% | 95.9% | 98.0% | 0.8535 | 16 | 0 | 67 | 0 | 0 / 0 |
| V01 prototype 75% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 | 0 | 0 / 0 |
| V01 prototype 100% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 | 0 | 0 / 0 |
| V02 max 10% | 63.3% | 89.8% | 95.9% | 0.7659 | 10 | 0 | 0 | 0 | 1 / 0 |
| V02 max 25% | 73.5% | 91.8% | 98.0% | 0.8345 | 15 | 0 | 22, 67, 69 | 0 | 0 / 0 |
| V02 max 50% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 67 | 0 | 0 / 0 |
| V02 max 75% | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | 70 | 0 | 0 / 0 |
| V02 max 100% | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | 70 | 0 | 0 / 0 |
| V03 mean 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 27 | 0 | 1 / 0 |
| V03 mean 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 | 0 | 0 / 0 |
| V03 mean 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 25, 67 | 0 | 0 / 0 |
| V03 mean 75% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 25 | 0 | 0 / 0 |
| V03 mean 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 25 | 0 | 0 / 0 |

There were no first-choice regressions against taxonomy or matched one-shot. Lower ranks did regress. At 10%, prototype and mean moved Blue #56 from second to fourth versus one-shot, reducing Top-3. Prototype at 50% moved Banded #20 from second to third. At 25% and above all three removed the ten Blue → Fairy errors, as one-shot already did. All four Fairy and four Stork-billed first choices survived throughout.

### Per-species Top-1 / Top-3 / Top-5 hits

| Method | Dwarf (5) | Banded (14) | Stork-billed (4) | Blue (15) | Bar-bellied (7) | Fairy (4) |
|---|---|---|---|---|---|---|
| Taxonomy | 4/5/5 | 5/8/11 | 4/4/4 | 4/14/15 | 0/2/6 | 4/4/4 |
| Text V02 50% | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 2/5/7 | 4/4/4 |
| One-shot 10% | 4/5/5 | 6/12/12 | 4/4/4 | 13/15/15 | 0/4/7 | 4/4/4 |
| One-shot 25% | 4/5/5 | 7/12/12 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| One-shot 50% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 2/6/7 | 4/4/4 |
| One-shot 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| One-shot 100% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V01 prototype 10% | 4/5/5 | 7/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| V01 prototype 25% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| V01 prototype 50% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V01 prototype 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V01 prototype 100% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V02 max 10% | 4/5/5 | 6/12/12 | 4/4/4 | 13/15/15 | 0/4/7 | 4/4/4 |
| V02 max 25% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 2/4/7 | 4/4/4 |
| V02 max 50% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V02 max 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| V02 max 100% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| V03 mean 10% | 4/5/5 | 7/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| V03 mean 25% | 4/5/5 | 7/12/12 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| V03 mean 50% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V03 mean 75% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| V03 mean 100% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |

### Why the methods differed

Individual reference cosines follow the frozen order. Values below are uncalibrated similarities. The local cases file contains all 882 individual comparisons (49 × 6 × 3).

| Query | Candidate | First | Second | Third | Prototype | Maximum | Mean |
|---|---|---:|---:|---:|---:|---:|---:|
| #25 | Banded (true) | .82060 | .79144 | .81900 | .84147 | .82060 | .81034 |
| #25 | Stork-billed | .82577 | .74853 | .82103 | .84237 | .82577 | .79844 |
| #70 | Bar-bellied (true) | .74392 | .85536 | .73650 | .81572 | .85536 | .77859 |
| #70 | Fairy | .83626 | .78365 | .83343 | .84539 | .83626 | .81778 |

Banded #25 had more consistent agreement across views. The raw mean overcame the original Stork-billed lead at 50% and above, raising Banded to 9/14. Characteristics still reached 10/14. For #70 only the second Bar-bellied view beat the strongest Fairy view. Maximum at 75% and 100% recovered it, reaching 4/7. Neither result establishes the cause of the visual match.

### Separation across six reference sets

For each query take its true-species score minus the highest score among the other five represented species. Each cell gives mean true / mean strongest rival / mean gap, including shortlist misses for diagnostics only.

| Group | Prototype | Maximum | Mean |
|---|---|---|---|
| all | 0.9178 / 0.8346 / 0.0832 | 0.9185 / 0.8283 / 0.0902 | 0.8825 / 0.8066 / 0.0759 |
| Black-backed Dwarf-Kingfisher | 0.9397 / 0.8566 / 0.0832 | 0.9378 / 0.8442 / 0.0936 | 0.9294 / 0.8119 / 0.1175 |
| Banded Kingfisher | 0.8695 / 0.8193 / 0.0503 | 0.8654 / 0.8152 / 0.0501 | 0.8374 / 0.8062 / 0.0312 |
| Stork-billed Kingfisher | 0.9291 / 0.8177 / 0.1114 | 0.9311 / 0.8169 / 0.1142 | 0.8807 / 0.8087 / 0.0720 |
| Blue Pitta | 0.9419 / 0.8432 / 0.0988 | 0.9487 / 0.8379 / 0.1108 | 0.9009 / 0.8048 / 0.0961 |
| Bar-bellied Pitta | 0.9099 / 0.8240 / 0.0859 | 0.9165 / 0.8206 / 0.0959 | 0.8685 / 0.7958 / 0.0727 |
| Fairy Pitta | 0.9707 / 0.8640 / 0.1067 | 0.9579 / 0.8428 / 0.1150 | 0.9390 / 0.8247 / 0.1143 |

One-shot averaged 0.9059 / 0.8131 / 0.0928. None increased this overall gap. A change against the strongest of five references need not affect a movable shortlist position.

## How three views contribute

Each unit vector describes a photo in the existing 768-dimensional BioCLIP space. Let q be a query, r₁ through r₃ the frozen references, sᵢ = q · rᵢ and m = (r₁ + r₂ + r₃) / 3.

- **V01 normalized prototype** uses q · (m / ‖m‖). It represents the shared direction as one unit vector.
- **V02 maximum** uses max(s₁, s₂, s₃). A single similar view can win even if the other views disagree. Here V02 labels an image method, distinct from the earlier V02 text control.
- **V03 mean** uses (s₁ + s₂ + s₃) / 3 = q · m. It leaves m unnormalized. Diverse directions can shorten m. V01 divides out this length, which varies by species and can change their relative scores.

```python
# refs has three unit rows. q is the cached unit image vector.
dots = refs @ q
m = refs.mean(axis=0)
prototype = q @ (m / np.linalg.norm(m))
maximum = dots.max()
mean_score = dots.mean()
combined = (1 - w) * taxonomy + w * maximum  # example using only V02
```

The unchanged taxonomy ranking retrieves ten. Stable sorting by (1 − w)B + wR moves only the six covered species that were actually retrieved, within their occupied positions. No characteristics enter an image score. Scores for non-retrieved references are diagnostic. Browser caching uses the equivalent prototype formula mean_score / ‖m‖. A zero-length centroid is invalid.

### Storage and computation

One Float32 vector requires 768 × 4 = 3,072 bytes. Projected vector-only storage excludes metadata, previews and the existing taxonomy model. The 623 column estimates full coverage only. Six species were evaluated.

| Representation | Stored per species | Six species | Projected 623 | Query operations per covered candidate |
|---|---:|---:|---:|---|
| One-shot | 3,072 B | 18,432 B | 1,913,856 B | One dot |
| Normalized prototype | 3,072 B | 18,432 B | 1,913,856 B | One dot with precomputed unit prototype |
| Maximum | 9,216 B | 55,296 B | 5,741,568 B | Three dots and a maximum |
| Mean | 3,072 B | 18,432 B | 1,913,856 B | One dot with precomputed unnormalized mean |

The research workspace keeps all 18 image vectors to display individual evidence and switch methods. It also includes six characteristic vectors. Measured local sizes were 108,333 bytes for vectors.json including base64, descriptions and metadata, 180,428 bytes for 18 optional stripped WebP previews and 204,232 bytes for the test-only queries. The 14,214-byte selection manifest and raw cases stay outside the browser package.

## Reproduce locally

Use the existing locked environment, AI-A03.1 inputs, split and run-1 results, unchanged source photos for previews and staged release. Run from the repository root in PowerShell. Freeze checks the predetermined manifest and refuses replacements. Choose a fresh evaluation name. The automated parity checks read run-1, so use that name on first setup.

```powershell
$py = './tools/ai/.venv/Scripts/python.exe'
& $py -B tools/ai/a03_three.py freeze
& $py -B tools/ai/a03_three.py replay-2
& $py -B tools/ai/a03_ui.py --previews
& $py -B -m unittest discover -s tools/ai
npm test
npm run lint
npm run build
node scripts/check-research.mjs
npm run dev -- --host 127.0.0.1
```

Private outputs are in `tools/ai/outputs/ai-a03-2/`. references.json records the source paths, hashes, group flags, reasons and holdout identities. Each run's cases.json includes all taxonomy scores, individual and aggregate scores under three by UUID, fixed-slot orders and true ranks. summary.json contains counts, photo indices of corrections and regressions, per-species metrics and separation. The old output directories are unchanged.

Open `/research/identify` on the development origin. Select a photo and identify once. Choose Three-shot, retrieval 10 and the desired representation and weight. The existing workspace starts at retrieval 20. Three-shot starts at 75% using the normalized prototype and remembers its weight independently. Inspect a species to see the three numbered previews, individual cosines and aggregate. Schema 2 JSON records the reference count, representation, reference IDs and individual scores without image data. Missing previews are optional. The local preparation command supersedes the old six-preview workflow.

## Checks

Replaying AI-A03.1 matched every stored case before three-shot scoring. Two AI-A03.2 runs produced identical case and summary digests. All 50 Python tests and 59 application tests passed, including all 49 × 22 = 1,078 ranking comparisons against Python. Chrome 159 reproduced the cached Top-10 for all three methods at 75% on #38. The live WASM check exercised all three selectors, reference previews, JSON exports, mobile layout, themes and crop changes. A single inference served all control changes, with a second after cropping. Live taxonomy scores differed from native by at most 0.00227 on this one photo. This does not measure inference parity across other devices. The production Identify smoke test returned five matches with a single model load and no unexpected requests. Type checking, lint and production build passed. No research payloads or route markers were found in the production output.
