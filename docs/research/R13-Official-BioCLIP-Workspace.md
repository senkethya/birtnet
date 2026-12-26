# R13 · Official BioCLIP vs BirdNet Research

Open `/research/identify` with `npm run dev` on localhost after the [R12 setup](R12-Official-BioCLIP-Integration.md). Install the local AI package, choose a file and optional crop, then identify. The research workspace is omitted from the public build. No new model, dataset or production scoring policy is involved.

## Comparing results

The research worker uses the same installed BioCLIP 2 INT8 encoder session twice per query. BirdNet B, existing experimental methods and the single Prompt Laboratory share the center-cropped feature. Official classification uses a separate full-frame antialiased bilinear feature. Each displayed time is an encoder run only. Changing a method, sorting, scope or label reuses the features. One photo and one applied crop feed both transforms. Correct Photo Species affects annotations and recording only.

The official panel uses R12's published vectors, learned exponential scale, filtered softmax and full-ancestor sums of species probabilities above 1e-9. Raw cosine and population-dependent softmax have distinct columns. Neither is calibrated confidence. Common names come from the local catalogue for mapped Cambodian rows or from the published label file when available globally. Scientific names follow the official lineage in this panel. Higher ranks have no published common-name field. Evaluation uses the verified R12 mapping, including previous names, and leaves unmapped targets unavailable. The expected eBird taxonomy stays in the shared context. BirdNet's existing family and genus methods continue to score independently.

| Official scope | Candidate population |
| --- | --- |
| Cambodia · recorded | 542 R12 mappings among the 623 eligible UUIDs |
| Cambodia · all mapped | All 604 accepted Cambodian catalogue mappings, including non-default occurrence records |
| Matched Cambodia | Intersection of the current BirdNet retrieval with valid active-method evidence and accepted R12 mappings. Both species panels use exactly this set. |
| Global | All 867,455 published taxa, including non-birds. Separate from the Cambodian comparison. |

Changing the official table level or sort never changes the underlying rank. Expand a group to inspect contributions. Standard Cambodian views expose all ranked groups and species. To bound browser memory, global inspection and exports show the first 100 at each rank plus all mapped taxa at their true global ranks. Group counts cover all contributors and global lists show the leading 25. Sorting is within this displayed subset. Global selection streams the pinned 2.48 GiB matrix in feature order from the local R12 snapshot plus the 91.6 MB label file. The local Vite route is read-only, restricted to loopback and verifies the pinned file hashes. Global mode requires substantial memory for taxonomy parsing. No photo or embedding is posted to this route. Switching scopes after completion reuses the current global ranking.

## Reports and persistence

Use the existing Markdown, JSON or CSV buttons on any BirdNet ranking after the comparison loads. Each includes the selected BirdNet ranking, all BirdNet summaries, the official ranking views, scope, feature provenance, timings and evaluation metadata. Reports include local filenames, never image bytes. Select Record comparison to store a timestamped summary under Evaluation scoreboard → Official BioCLIP × BirdNet. This local history uses `birdnet.research.comparisons.v1`, separate from the prompt-record schema and its backups. Use ranking exports for the detailed rows.

## Regression checks

```powershell
npm test
npm run lint
npm run build
node scripts/check-r13.mjs
node scripts/check-scoring-independence.mjs
```

The Chrome comparison check requires the R12 private reference and original first photo. It compares the recorded top five at four levels against the existing R12 WASM-feature reference, checks the global winner, uses an unlabelled → correct → incorrect → cleared sequence, verifies shared matched UUIDs, checks display sorting, scoreboard capture, exports and 375/1320 px widths. The original independence harness also checks the cached BirdNet vector, taxonomic and characteristic scores, prompt batch and report invariance. These are integration checks, not an accuracy experiment.
