# AI-A03.3 — Five-shot image recognition

**Five-shot maximum similarity recovered two Banded Kingfishers.** With 75% or 100% image weight, first-choice hits rose from 37 (one) to 38 (three) to 40 (five) out of 49. The two gains over three-shot both depended on the same additional reference. Adding views did not improve every method. At 10%, mean similarity lost a previously correct Banded Kingfisher.

This is an exploratory, photo-weighted replay of a small, repeatedly examined holdout. The highest observed settings reached the fixed-slot ceiling on these cases. They have no independent validation.

## Frozen selections

Private references.json was written before five-shot scoring. Its SHA-256 is `672dcdd1c578ff29ac1ec5ded9b4386f6644183d7d337df5f6f36ce385779514`. It pins the [three-shot manifest](AI-A03.2-Three-Shot-Recognition.md), the original [split and master scorecard](AI-A03.1-One-Shot-Recognition.md) and the ordered query hashes. Each list starts with the original one-shot reference. Positions 1–3 preserve the prior triple. All 30 reference hashes and 49 query hashes are distinct. Original exclusions remain in force.

| Species | Original three | Added in order | Selection and limitations |
|---|---|---|---|
| Black-backed Dwarf-Kingfisher | 7, 6, 9 | 5, 8 | Wider framing and changed head angle within one burst |
| Banded Kingfisher | 13, 10, 14 | 11, 12 | Two wider views from the same branch sequence |
| Stork-billed Kingfisher | 34, 29, 35 | 32, 33 | Flight and perched silhouette from screenshots |
| Blue Pitta | 43, 44, 47 | 42, 46 | Rock scene and shaded angled view. Left out the similar perch view #45 |
| Bar-bellied Pitta | 63, 60, 64 | 61, 62 | Side views on log and ground from screenshots |
| Fairy Pitta | 82, 77, 79 | 80, 83 | Walking and upright branch views. Left out #81 with similar ground setting to #82 |

Only Blue and Fairy had more than two unused reserves. Selection used the earlier visual review without reference to five-shot scores. No reselection followed. No flagged camera sequence crosses the split, but screenshots lack field encounter data and the pitta series may share backgrounds or individuals. Adding two frames from one burst provides less independent evidence than two distinct encounters. No sex-specific inference was made.

## Method

The replay first checks all preserved AI-A03.1 and AI-A03.2 case results. It uses the same cached unit-length 768-dimensional INT8 encoder outputs. For a query q and five reference vectors rᵢ, let sᵢ = q · rᵢ and m = Σrᵢ / 5.

- V01 uses q · (m / ‖m‖), the normalized prototype.
- V02 uses max(sᵢ), the strongest individual view. Text V02 is a separate characteristic control.
- V03 uses Σsᵢ / 5 = q · m. The mean vector retains its length.

Taxonomy cosine B orders all 623 eligible UUIDs. In the original Top-10, rank only covered species by (1 − w)B + wR. Use the original slots and stable ties. Every other rank stays fixed. Characteristic scores never enter the image blends. All 49 photos count, including the missed target. MRR averages reciprocal true rank. Similarities are uncalibrated.

## Results

Fixed and lost count first choices compared with taxonomy. Confusion counts show Blue → Fairy and Fairy → Blue. The final two columns identify photos that gained or lost a correct first choice against the same three-shot method and weight.

| Method | Top-1 | Top-3 | Top-5 | MRR | Fixed | Lost | Confusion | Gained vs three | Lost vs three |
|---|---:|---:|---:|---:|---:|---:|---|---|---|
| Taxonomy | 42.9% | 75.5% | 91.8% | 0.6209 | 0 | 0 | 10 / 0 | — | — |
| Text V02 50% | 77.6% | 93.9% | 98.0% | 0.8600 | 17 | 0 | 0 / 0 | — | — |
| One 10% | 63.3% | 89.8% | 95.9% | 0.7659 | 10 | 0 | 1 / 0 | — | — |
| One 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 / 0 | — | — |
| One 50% | 73.5% | 95.9% | 98.0% | 0.8433 | 15 | 0 | 0 / 0 | — | — |
| One 75% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 | — | — |
| One 100% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 | — | — |
| Three V01 prototype 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 1 / 0 | — | — |
| Three V01 prototype 25% | 69.4% | 91.8% | 98.0% | 0.8038 | 13 | 0 | 0 / 0 | — | — |
| Three V01 prototype 50% | 75.5% | 95.9% | 98.0% | 0.8535 | 16 | 0 | 0 / 0 | — | — |
| Three V01 prototype 75% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 | — | — |
| Three V01 prototype 100% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 | — | — |
| Three V02 max 10% | 63.3% | 89.8% | 95.9% | 0.7659 | 10 | 0 | 1 / 0 | — | — |
| Three V02 max 25% | 73.5% | 91.8% | 98.0% | 0.8345 | 15 | 0 | 0 / 0 | — | — |
| Three V02 max 50% | 75.5% | 95.9% | 98.0% | 0.8569 | 16 | 0 | 0 / 0 | — | — |
| Three V02 max 75% | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | 0 / 0 | — | — |
| Three V02 max 100% | 77.6% | 98.0% | 98.0% | 0.8722 | 17 | 0 | 0 / 0 | — | — |
| Three V03 mean 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 1 / 0 | — | — |
| Three V03 mean 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 / 0 | — | — |
| Three V03 mean 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | — | — |
| Three V03 mean 75% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | — | — |
| Three V03 mean 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | — | — |
| Five V01 prototype 10% | 65.3% | 87.8% | 95.9% | 0.7710 | 11 | 0 | 1 / 0 | 0 | 0 |
| Five V01 prototype 25% | 71.4% | 91.8% | 98.0% | 0.8174 | 14 | 0 | 0 / 0 | 69 | 0 |
| Five V01 prototype 50% | 77.6% | 95.9% | 98.0% | 0.8637 | 17 | 0 | 0 / 0 | 25 | 0 |
| Five V01 prototype 75% | 77.6% | 95.9% | 98.0% | 0.8637 | 17 | 0 | 0 / 0 | 25 | 0 |
| Five V01 prototype 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | 25 | 0 |
| Five V02 max 10% | 63.3% | 87.8% | 95.9% | 0.7608 | 10 | 0 | 0 / 0 | 0 | 0 |
| Five V02 max 25% | 73.5% | 91.8% | 98.0% | 0.8345 | 15 | 0 | 0 / 0 | 0 | 0 |
| Five V02 max 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | 25 | 0 |
| Five V02 max 75% | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 | 19, 25 | 0 |
| Five V02 max 100% | 81.6% | 98.0% | 98.0% | 0.8926 | 19 | 0 | 0 / 0 | 19, 25 | 0 |
| Five V03 mean 10% | 63.3% | 87.8% | 95.9% | 0.7608 | 10 | 0 | 1 / 0 | 0 | 27 |
| Five V03 mean 25% | 67.3% | 89.8% | 95.9% | 0.7863 | 12 | 0 | 0 / 0 | 0 | 0 |
| Five V03 mean 50% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | 0 | 0 |
| Five V03 mean 75% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | 0 | 0 |
| Five V03 mean 100% | 77.6% | 95.9% | 98.0% | 0.8671 | 17 | 0 | 0 / 0 | 0 | 0 |

### Per-species Top-1 / Top-3 / Top-5 hits

| Method | Dwarf (5) | Banded (14) | Stork-billed (4) | Blue (15) | Bar-bellied (7) | Fairy (4) |
|---|---|---|---|---|---|---|
| Taxonomy | 4/5/5 | 5/8/11 | 4/4/4 | 4/14/15 | 0/2/6 | 4/4/4 |
| Text V02 50% | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 2/5/7 | 4/4/4 |
| One 10% | 4/5/5 | 6/12/12 | 4/4/4 | 13/15/15 | 0/4/7 | 4/4/4 |
| One 25% | 4/5/5 | 7/12/12 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| One 50% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 2/6/7 | 4/4/4 |
| One 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| One 100% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V01 prototype 10% | 4/5/5 | 7/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| Three V01 prototype 25% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| Three V01 prototype 50% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V01 prototype 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V01 prototype 100% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V02 max 10% | 4/5/5 | 6/12/12 | 4/4/4 | 13/15/15 | 0/4/7 | 4/4/4 |
| Three V02 max 25% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 2/4/7 | 4/4/4 |
| Three V02 max 50% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V02 max 75% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| Three V02 max 100% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| Three V03 mean 10% | 4/5/5 | 7/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| Three V03 mean 25% | 4/5/5 | 7/12/12 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| Three V03 mean 50% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V03 mean 75% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Three V03 mean 100% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V01 prototype 10% | 4/5/5 | 7/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| Five V01 prototype 25% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 1/4/7 | 4/4/4 |
| Five V01 prototype 50% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V01 prototype 75% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V01 prototype 100% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V02 max 10% | 4/5/5 | 6/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| Five V02 max 25% | 4/5/5 | 8/13/13 | 4/4/4 | 14/15/15 | 2/4/7 | 4/4/4 |
| Five V02 max 50% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V02 max 75% | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| Five V02 max 100% | 4/5/5 | 10/13/13 | 4/4/4 | 14/15/15 | 4/7/7 | 4/4/4 |
| Five V03 mean 10% | 4/5/5 | 6/12/12 | 4/4/4 | 13/14/15 | 0/4/7 | 4/4/4 |
| Five V03 mean 25% | 4/5/5 | 7/12/12 | 4/4/4 | 14/15/15 | 0/4/7 | 4/4/4 |
| Five V03 mean 50% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V03 mean 75% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |
| Five V03 mean 100% | 4/5/5 | 9/13/13 | 4/4/4 | 14/15/15 | 3/6/7 | 4/4/4 |

### Individual evidence and errors

Numbers below follow the ordered references above. The private case file stores all 1,470 five-shot individual similarities across 49 queries and six covered species.

| Query | Candidate | First | Second | Third | Fourth | Fifth |
|---|---|---:|---:|---:|---:|---:|
| #19 | Banded | .81074 | .79022 | .82706 | .77037 | .84309 |
| #19 | Stork-billed | .84151 | .78203 | .81700 | .82376 | .83683 |
| #25 | Banded | .82060 | .79144 | .81900 | .76967 | .84783 |
| #25 | Stork-billed | .82577 | .74853 | .82103 | .77579 | .79125 |
| #27 | Banded | .79713 | .72775 | .81814 | .70395 | .78752 |
| #27 | Blue Pitta | .72516 | .62787 | .62801 | .68215 | .65377 |

- **Banded.** Reference #12 raised the maximum above Stork-billed for #19 and #25. Both moved from second to first at 75% and 100%, bringing Banded to 10/14, equal to the text control. The #19 image margin was only 0.00158. For #27 the additional views diluted the mean advantage over Blue Pitta and the 10% blend fell from first to second. Prototype at 75% also moved #20 from second to third.
- **Bar-bellied.** Prototype at 25% recovered #69 from third. Maximum at 75% and 100% held at 4/7, unchanged from three-shot. All three other first positions were locked by uncovered species.
- **Blue and Fairy.** At 25% or more all three methods preserved the previous removal of ten Blue → Fairy errors. Fairy remained 4/4. At 10% maximum, #56 changed from Fairy to Bar-bellied and Blue fell from second to fourth. Zero Blue → Fairy errors there did not mean another correct identification.
- **Remaining ceiling.** Retrieval was 45/49 within five, 48/49 within ten and 49/49 within twenty. Banded #24 was 14th. The eight uncovered winners for #0, 15, 20, 28, 51, 65, 66 and 71 could not move. The other 40 cases were all correct at the strongest observed maximum settings. No additional references for these same six species can overcome those nine restrictions under the frozen policy.

### Correct versus competing similarity

Each cell gives the average true score / strongest other score / difference. This diagnostic compares the six reference sets, including queries outside retrieval. It does not promote outsiders.

| Group | Normalized prototype | Maximum | Mean |
|---|---|---|---|
| all | 0.9215 / 0.8379 / 0.0835 | 0.9237 / 0.8452 / 0.0786 | 0.8849 / 0.8105 / 0.0744 |
| Black-backed Dwarf-Kingfisher | 0.9451 / 0.8557 / 0.0894 | 0.9435 / 0.8442 / 0.0993 | 0.9297 / 0.8135 / 0.1161 |
| Banded Kingfisher | 0.8650 / 0.8179 / 0.0471 | 0.8721 / 0.8161 / 0.0560 | 0.8282 / 0.8021 / 0.0261 |
| Stork-billed Kingfisher | 0.9416 / 0.8177 / 0.1239 | 0.9425 / 0.8169 / 0.1257 | 0.8952 / 0.8044 / 0.0908 |
| Blue Pitta | 0.9514 / 0.8532 / 0.0982 | 0.9510 / 0.8837 / 0.0672 | 0.9086 / 0.8175 / 0.0911 |
| Bar-bellied Pitta | 0.9102 / 0.8272 / 0.0829 | 0.9179 / 0.8237 / 0.0942 | 0.8721 / 0.8017 / 0.0703 |
| Fairy Pitta | 0.9770 / 0.8675 / 0.1094 | 0.9692 / 0.8695 / 0.0997 | 0.9504 / 0.8312 / 0.1192 |

The maximum gap fell from 0.0928 with one reference to 0.0902 with three and 0.0786 with five. Taking more maxima increased competing scores too. This diagnostic spans all six species while first place depends on the retrieved competitors and the available slots. A higher hit count here does not show uniformly stronger separation.

## Storage and cost

One Float32 row uses 768 × 4 = 3,072 bytes. Estimates below cover reference vectors only and assume precomputation where possible. The 623-species column is hypothetical.

| Representation | Bytes per species | Six species | 623 species | Per candidate |
|---|---:|---:|---:|---|
| One-shot, normalized prototype or unnormalized mean | 3,072 | 18,432 | 1,913,856 | One dot |
| Three-shot maximum | 9,216 | 55,296 | 5,741,568 | Three dots and max |
| Five-shot maximum | 15,360 | 92,160 | 9,569,280 | Five dots and max |

Maximum needs 67% more reference storage and dot products going from three to five. On this holdout it added two correct first choices at 75%, none at 25%. The development package retains each of the 30 reference embeddings once so it can show every score and use ordered prefixes for one and three. It also stores six approved text vectors. The interface caches all individual dots and both sets of aggregates per input. Switching methods or weights runs no new inference.

Measured local files under `tools/ai/outputs/ai-a03-3/` include references.json (21,345 bytes), private/vectors.json (158,755 bytes including metadata, descriptions and base64), 30 optional WebP previews (288,450 bytes total) and private/queries.json (204,232 test-only bytes). The previous packages stay untouched. The loopback-only Vite handler serves the current package and optional hashed previews. Reference #5 uses the existing camera-embedded JPEG reader for its NEF preview.

## Local replay and workspace

Use the existing environment, staged model package, original inventory-2 cache, approved characteristic assets, AI-A03.1 split and run-1, AI-A03.2 selection and run-1. The following PowerShell commands run from the repository root. Freeze verifies existing selections without replacing them. Use run-1 for first setup and a new name for each replay.

```powershell
$py = './tools/ai/.venv/Scripts/python.exe'
& $py -B tools/ai/a03_five.py freeze
& $py -B tools/ai/a03_five.py replay-2
& $py -B tools/ai/a03_ui.py --previews
& $py -B -m unittest discover -s tools/ai
npm test
npm run lint
npm run build
node scripts/check-research.mjs
npm run dev -- --host 127.0.0.1
```

Omit --previews if originals are unavailable. The UI parity test uses the prepared package and run-1. The browser script requires Chrome, the source fixture and previews. On the local development origin open /research/identify, install the existing package if needed, choose a photo and press Identify. Select Five-shot and set retrieval to 10 for these experiments (workspace default 20). Choose a representation and weight. Five-shot starts at 75% independently of three-shot. Inspect a covered row for the five thumbnails and scores. Export JSON includes the active representation, count, ordered checksums and similarities under each covered candidate’s analysis.individual. No photos are included.

In each private run, cases.json contains the original 623 scores and ranks, intermediate shortlist, three and five diagnostic groups by UUID and final results for each configuration. The unchanged tail follows the original Top-10. summary.json includes per-species counts and the photo indices of corrections and regressions. The three_fixed and three_lost lists compare matching weights and methods.

## Verification

- 52 Python tests, 59 application tests, type checking, lint and production build passed. The original one- and three-shot cases reproduced exactly. Two five-shot runs had identical case and summary digests.
- TypeScript reproduced all 1,813 rankings (49 × 37) against Python, including the unchanged tail. A separate check reconstructed all 735 five-shot orders from the occupied slots. Individual first-three scores matched throughout.
- Chrome 159 matched cached Python Top-10 orders for all three representations at 75% on #38. Live WASM inference took 2.68 s in the research check. The maximum absolute browser/native taxonomy difference was 0.00227 for this source photo. This single input does not establish broad inference parity.
- Chrome verified three and five previews, nested exported IDs, representation and weight switching, both themes, mobile layout and cropping. Controls shared one inference, followed by one more after cropping. The production smoke test returned five internal matches with one model download and no unexpected network requests. The build contained no research assets or route markers.
