# BETA-01C — Cambodian catalogue and BioCLIP 2 text embeddings

> Historical release. [BETA-01C.1](BETA-01C.1-eBird-Clements.md) supersedes the active taxonomy and embedding package. Use the commands below only with the 0.1.0 checkout.

15 December 2026 · Dataset 0.1.0 · JSON schema version 1.0.0 · Internal Beta

The [master](../../data/master/birds.json) contains 707 species in 349 genera, 93 families and 25 orders of Aves. The owner-approved v6 sections supply 654 recorded and 53 potential species after reconciliation. All 707 participate in the text package. Of those, 14 have a provisional legacy mapping. The [release manifest](../../data/master/manifest.json) binds the version, counts and canonical JSON digest.

## Taxonomy attribution

AviList Core Team. 2026. [AviList: The Global Avian Checklist, v2025b](https://doi.org/10.2173/avilist.v2025b). © 2026 AviList Core Team. Licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

BirdNet selected 707 species, converted the taxonomy to JSON and linked it to internal UUIDs, legacy records and owner-approved Cambodian occurrence categories. See the [third-party notices](../../THIRD_PARTY_NOTICES.md) for the source workbook and attribution details.

## Source reconciliation

- The owner approved the main and additional tables in `Illustration eBirds of Cambodia 667 with List v6.pdf` for this baseline. BN-DOC-004's older v4 estimate is superseded for this import. The headings and printed identifiers are not counts. Main pages 104–144 contain **657 rows**. The sequence skips the ten odd numbers from 429 through 447. No. 665 appears on page 114, and 666 belongs to both Brown Booby (106) and Cambodian Flowerpecker (131). There is no 667 in the table. The additional section begins partway down page 144 and ends on page 147 with **54 rows**.
- The master preserves PDF page, section, printed number, English and scientific spellings and the parallel Robson labels where present. Wrapped lines are joined, embedded break characters normalized and Khmer annotations left for visual review. Use the three-part PDF locator to trace a row. Each recorded pair for swifts, swallows and stonechats below collapses to one species, giving 657 − 3 = 654. One additional row remains unresolved, giving 54 − 1 = 53.
- All four records in the owner's prototype `birds.json` were checked. IDs 1245 and 12456 are linked to Coppersmith Barbet and Blue-tailed Bee-eater. The prototype supplies no occurrence or media evidence. Its duplicated image links and unreliable content were not imported. The original PDF and JSON remain private and unchanged.
- Taxonomy follows [AviList Core Team (2026), The Global Avian Checklist v2025b](https://doi.org/10.2173/avilist.v2025b), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [publisher](https://www.avilist.org/checklist/v2025b/) returned HTTP 403 for direct workbook download. Used the [pinned Birdview mirror](https://github.com/google/birdview/blob/085530d9b1718517132ddfacd38563185a4c05f7/third_party/avilist/AviList-v2025b-10Jun2026-extended.xlsx) of the extended workbook. Attribution, file hashes, versions and modifications are in the master's sources. No change to the original checklist is implied.
- Compared both legacy names against 11,131 species rows, using the workbook's alternate English columns for matching. Compared names without punctuation or case differences and normalized grey/gray. Resolved changes of genus and spelling to canonical AviList names. Checked exceptions against subordinate taxa and range information, the parallel legacy column and the [Avibase Cambodian checklist](https://avibase.bsc-eoc.org/checklist.jsp?region=KH). An independent pass matched all 707 canonical English names, binomials, families, orders and external IDs to the workbook and accounted for all 715 source rows. AviList omits Scarlet Minivet's Cornell code, retained as null.
- Occurrence reflects the approved legacy sections. It is independent of taxonomy review, model output and any current national records committee decision. No occurrence has been promoted from a model prediction. The prior 31-species evaluation was a fixture and does not establish catalogue identity.

## Open decisions

Three unresolved source rows have no species UUID or embedding. Additional no. 11 (page 144) gives Herring Gull, *Larus argentatus*. The historical complex needs clarification before selecting a post-split taxon. Prototype 124567, Little Bee Eater, lacks supporting v6 evidence and must not be assumed to mean Little Green Bee-eater. Prototype 1245678, Pied Fantail, lacks a specific taxon. Keep the original labels even after review.

The following 14 accepted AviList concepts have `PENDING_REVIEW` on the source mapping. Their UUIDs belong to the named canonical species. If review selects a different concept, reassign the source relationship without repurposing its UUID.

| PDF page / no. | Canonical species | Issue |
| --- | --- | --- |
| 112 / 133 | Purple Swamphen | Different swamphen groups in the two columns |
| 120 / 258 | Eastern Barn Owl | Regional split from Barn Owl |
| 121 / 283 | Edible-nest Swiftlet | Germain's Swiftlet at subordinate rank |
| 121 / 288, 289 | Fork-tailed Swift | Pacific and Cook's Swift consolidated |
| 122 / 300 | Pacific Swallow | Printed name now denotes Tahiti Swallow |
| 122 / 301, 302 | Eastern Red-rumped Swallow | Includes Striated Swallow |
| 125 / 338 | Blue-eared Barbet | Printed binomial now denotes Black-eared Barbet |
| 128 / 387 | Scarlet Minivet | Legacy speciosus within the broader species |
| 128 / 388 | Oriental Cuckooshrike | Regional split from Large Cuckooshrike |
| 128 / 389 | Indochinese Cuckooshrike | Printed scientific name duplicates a minivet |
| 135 / 521, 522 | Siberian Stonechat | Includes Amur Stonechat |
| 137 / 556 | Blue-and-white Flycatcher | Scientific cell names an African species |
| 140 / 593 | Rufous-fronted Babbler | Buff-chested Babbler at subordinate rank |
| 145 / additional 25 | Clamorous Reed Warbler | English text repeated in scientific cell |

## Master contract

The JSON master is the persistent identity register. UUIDv4 values were allocated once for all ranks below Aves. Retain IDs for ordinary name or slug corrections, keep legacy references and review splits and merges explicitly. Never rebuild IDs from names, row order, previous fixture IDs or model outputs. External references use the pinned source with its sequence, Avibase ID and optional Cornell code. No new UUID is assigned by the generator.

Independent `names`, `descriptions` and `media` collections start empty. Absence means unknown or unavailable. Future entries reference species and source IDs, with language codes for text and rights for media. Display the canonical English name as fallback when Khmer is missing. Do not infer descriptions or use private evaluation photographs in the catalogue.

The validator enforces the current v6 source coverage. Changes require review and a new dataset version. Update only after checking source and identity changes. The manifest fingerprint is SHA-256 of UTF-8 JSON with sorted keys, compact separators and unescaped Unicode. The `release_metadata` function calculates the review values. Keep the schema version separate from the dataset version. Never edit the digest simply to bypass failed checks.

## Run from the repository root

Use the [existing Windows environment and verified local model](../../tools/ai/README.md). No new packages, weights, image inference or training are involved. Validation of the master uses only the Python standard library. The package validator uses the locked Python dependencies and needs no model execution.

```powershell
$py = '.\tools\ai\.venv\Scripts\python.exe'
& $py -B scripts/data/validate_catalogue.py
& $py -B -m unittest discover -s tools/ai -v
$out = 'tools/ai/outputs/bioclip2-0.1.0'
& $py -B tools/ai/species_embeddings.py validate $out
```

To regenerate on the GPU use a new directory. Generation validates the master, checks the model files, loads one session, computes all prototypes and validates the written package. Existing directories are never overwritten.

```powershell
& $py -B tools/ai/species_embeddings.py generate tools/ai/outputs/bioclip2-0.1.0-rebuild
```

## Embedding contract

The ignored local directory contains `manifest.json` and `text.f32`. Keep these files together. Use the master digest, model revision, prompt settings and package checksum to reject mixed assets. The manifest stores the [BioCLIP 2](https://huggingface.co/imageomics/bioclip-2/tree/2957b322090f9cb17ae72c71981c7218a28d81e0) revision, configuration and checkpoint hashes, runtime versions, ordered prompt templates, tokenizer context, normalization, scale and one entry per row with UUID, scientific name and SHA-256.

The existing text encoder expands 81 Imageomics prompts per canonical scientific name, normalizes each vector, averages the 81 and normalizes again. The matrix contains 707 × 768 little-endian float32 values in UUID order. Each zero-based row occupies 3,072 bytes starting at row × 3,072. Join via the manifest's speciesId. The row number only addresses the file. Regenerate after changes to source inputs or model configuration. Confirm licensing and mapping review before public redistribution.

## Verification on 15 December 2026

Text preparation took 243.40 seconds on the RTX 4070 Laptop GPU, excluding checkpoint loading. The final package used the existing FP32 model, 57,267 prompt strings and a learned logit multiplier of 100. No photos were processed. No network attempts were detected by the Python audit guard during generation.

The 2,171,904-byte matrix has SHA-256 `3da23b73269d0e5ab2b408246acb2746a3c76c4b3baed974e92d2ee088474a66`. Both the package validator and an independent little-endian readback passed. All 707 rows had distinct hashes, exact UUID/name coverage and norms within 0.000001 of one. All 18 unit tests passed. No accuracy or calibration conclusions follow from these integrity checks.
