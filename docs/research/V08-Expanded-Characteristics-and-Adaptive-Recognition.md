# V08 expanded characteristics and V07.2 adaptive recognition

V08 adds coverage. It did poorly at selecting the correct species. On 180 labelled records with identical 405-species competition, original BioCLIP won 107 times, V08 won 24 and adaptive family retrieval followed by V08 won 41. The three additional species wins over G04 came entirely from the nine quail records used to choose the profiles.

## Inputs and decisions

- Private V08-characteristics-450-draft-1 SHA-256 `e352b567740c9a69472ebfcebc52cf863363483cce2a096374913a6dc145288c`. All 450 unique UUIDs and scientific names match catalogue 0.2.2. The local recorded policy admits 405 of 623 species across all 93 families. The other 45 have no ranking vote. This leaves 218 eligible species without V08 scores.
- Both available owner backup files match the [reviewed V06.1 source](V06.1-Structured-Morphology.md). Keep the 30 approved entries and reuse the 28 eligible owner-derived B prompts and vectors from [V06.3](V06.3-Bird-Type.md). This retains prior corrections including Blue-winged Pitta, Dusky Broadbill and Cambodian Laughingthrush. The two excluded owner records use full general text for inspection only. Browser edits, histories and earlier packages are separate. Reconcile a newer exported backup before rebuilding. Browser-only changes cannot update frozen vectors.
- For 420 additions, concatenate supplied general traits in region order with commas. Append the general bare group for the combined condition. Retain sex and age variants for inspection only. No speculative additions or independent sparse appearance votes. Experimental scoring permission does not verify anatomy. The source reports consulted references for only 11 additions. Review uncertain descriptions before reuse. Blue-rumped Pitta alone won 64 of 223 independent C rankings, a potential source of false positives.
- The local BioCLIP 2 FP32 text encoder used revision `2957b322090f9cb17ae72c71981c7218a28d81e0`. The 900 prompt assignments yielded 888 distinct strings, 56 reused and 832 newly encoded. Maximum 61/77 tokens including boundaries. No truncation. The separate 4,068,920-byte package has SHA-256 `a2b0118902811fbdf8b0c5c4bdc6b5d1a367127e53b5eeecd034d6fa7cf8c9bd`.
- V07.2 resolves genus override, then family override, then frozen G04. Only Coturnix and Turnix use G06. The remaining 350 use G04. No family overrides were supplied. Inspection suggestions do not activate overrides. Resolve before ranking, then use the highest genus cosine per family. F01 can provide direct family evidence without assigning a fictitious genus. All 223 G04 family orders and scores matched the V07.1 run-3 cache exactly.
- Independent C ranks all covered eligible candidates by cosine. B remains separate. For the two family-first experiments only, retain covered candidates in the top family among all 93 and rank by C. No fallback on empty sets. No production filtering or score changes.

## Replay results

The seven partitions contain 223 records and 221 distinct image hashes. Two owl images overlap the frozen data. Reference photographs, controls, exploratory additions and tuning cases are not independent validation. The 15 Kingfishers records have family labels only. All other records have species labels. Missing targets count as misses in end-to-end species totals, never as zero cosine. Family accuracy uses the leading species' family for independent methods and first-stage family for pipelines. Retained counts labelled targets still present before final selection. Changes are paired species Top-1 corrections/losses against B in the same population.

| Full populations | Family /223 | Species /208 | Top-3 | Top-5 | Missing | Retained | +/− |
|---|---:|---:|---:|---:|---:|---:|---:|
| B 623 |197|122|168|183|0|208|0/0|
| V06.3 combined 28 |84|16|33|46|117|91|16/122|
| V08 anatomy 405 |44|3|16|29|28|180|0/119|
| V08 combined 405 |112|24|47|67|28|180|16/114|
| G04 → V08 |174|38|79|117|28|138|17/101|
| Adaptive → V08 |178|41|82|120|28|142|17/98|

| Matched candidates | Records | Family | Species | Retained | +/− |
|---|---:|---:|---:|---:|---:|
| B 28 |91|82|51|91|0/0|
| V06.3 and V08 combined 28, identical scores |91|70|16|91|15/50|
| G04 → V08 28 |91|79|20|79|16/47|
| Adaptive → V08 28 |91|80|21|80|16/46|
| B 405 |180|160|107|180|0/0|
| V08 combined 405 |180|98|24|180|16/99|
| G04 → V08 405 |180|138|38|138|17/86|
| Adaptive → V08 405 |180|142|41|142|17/83|

Matched rows require known species inside the candidate set. The 28-species pipelines returned no candidates on eight G04 and seven adaptive cases. In the full replay V08 versus V06.3 gained eight species wins and lost none. All eight came from newly covered targets. Missing labels in V08 span 28 records of Black-throated Sunbird, Brown Prinia, Collared Falconet, Eastern Marsh Harrier, Lesser Shortwing, Narcissus Flycatcher, Orange-headed Thrush, Red-headed Vulture and Shikra.

| Partition | Records | B family/species | V06.3 | V08 | G04 → V08 | Adaptive → V08 |
|---|---:|---:|---:|---:|---:|---:|
| held |49|43/21|39/8|39/8|49/13|49/13|
| uncovered |100|89/67|0/0|25/8|68/17|68/17|
| control |11|10/4|3/0|3/0|3/0|4/0|
| reference |30|24/17|28/8|28/8|26/6|26/6|
| Kingfishers |15|14/—|14/—|14/—|15/—|15/—|
| owls |9|9/5|0/0|0/0|9/2|9/2|
| Quails |9|8/8|0/0|3/0|4/0|7/3|

Adaptive versus G04 corrected five families and lost one. Turnicidae false positives fell from six to zero, Otididae rose from zero to one and Rostratulidae from four to five. Outside Quails there was one family correction and no species change. These findings do not establish generalization.

## Local execution

From the repository root with the existing private packages, model, cached queries, V07.1 replay and reviewed backup available, run the following. Skip encoding if the package exists. Creation is exclusive and replay needs a fresh folder name. Verify the pinned digest before using a regenerated file.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/v08.py "$HOME/Downloads/birdnet-traits.json"
node scripts/evaluate-v08.mjs reproduce-1
npm run dev
```

Open AI Research. V08 starts with combined evidence on each mount. Select anatomy or earlier datasets manually. Other saved method preferences remain independent. If V08 fails, check the private file and digest, then reload. No automatic older package substitution. After identification expand the family and genus panel for profiles, exact prompts and tokens. The independent table starts in descending C order. Switching views reuses the query.

Final ignored exports under `tools/ai/outputs/v08/private/run-2/` include cases.json with winner UUIDs, coverage, ranks and counts, summary.json with per-partition paired results, bias.json with all family false positives and dataset.json with provenance. No image encoding is needed to replay.

Verification used the full Vitest suite, lint, typecheck, production build and Chrome checks in scripts/check-comparison.mjs, scripts/check-research-preferences.mjs and scripts/check-research.mjs with PROMPT_LAB=1.
