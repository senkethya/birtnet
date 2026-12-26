# R08 · Research workspace

Run `npm run dev` and open `/research/identify` on localhost. The dev-only route uses the existing private encoded packages. The old research screens and their replay code remain on disk for reproducibility. The archived browser walkthroughs reference the previous layout.

## Reading results

Select a photograph and optionally choose a catalogue species beside it. Correct Photo Species is optional ground truth for highlighting, evaluation and exports. The editor's selected species controls the left side of the diagnostic comparison independently. In its JSON, `inspected` is the left-side evidence and `expectedSpecies` is photo metadata. The family comes from the catalogue and the genus from the first part of its scientific name. A new File clears the label. Applying a crop keeps it and clears the old image result until identification runs. Selecting methods, sorting, changing tabs and recording scores reuse the current result.

- Family and genus default to G04. F01–F04 score families directly. G01–G07 use the existing genus prompts. G08 averages its two component scores per genus before the family maximum. Click names to inspect prompts, tokens, components and Adaptive profile.
- C-V08 defaults to the existing combined anatomy and general bare-group representation. C-V06.3 uses the matching text/general/bareGroup representation. BioCLIP B remains separate. Independent retrieval selects by the chosen C column before table sorting. All eligible includes every eligible species. Family retrieval uses the best family for the chosen method or an explicit family. The star marks the expected label when present. Missing scores display a dash and sort last.
- Characteristic inspection uses the chosen inspection dataset. Editor backups remain in their existing strict format, separate from evaluation reports. Activating a local editor package makes it available for inspection without replacing either frozen ranking dataset.
- The prompt lab shares the experiment name and results between component and JSON views. Encoding uses the local text encoder. The scoreboard records snapshots including optional photo labels. Historical backups retain their original fields. Result exports can contain filenames, labels and notes. They exclude photo bytes and embedding vectors.

## Candidate retrieval and summaries

Each level has an active method among its checked comparison columns. Family and genus recognition use the full existing taxonomic pools independently. A manual taxon overrides the corresponding selection until Automatic is restored. It never replaces the prediction in the summary.

- F and G keep every eligible member of the selected family or genus. F+G is the UUID union, even when the two predictions disagree.
- Global Top-K ignores taxonomy and takes up to K scored species using the active species column. The default is C-V08 with K set to 623, which keeps all 405 covered species. All eligible also retains members without a score.
- Each summary ranks available evidence in descending order. Clicking a column only sorts the display. It does not change the active method, candidate set or correct rank.
- Coverage in the species section is measured inside the retained set. A known score can still be displayed when retrieval excluded the correct species, in which case there is no retained rank. Missing evidence has no numeric substitute. Clearing Correct Photo Species removes evaluation annotations.

Every ranking export carries all three levels, active methods, retrieval settings and coverage. JSON includes exact evidence and prompts. CSV separates summary and ranking records by Type. Markdown follows the displayed row order. Prompt and scoreboard exports remain independent.

## Adaptive profile schema

Family and genus overrides retain their UUID binding and representation. An optional `groupDescription` array supplies phrases. Only an explicit ordered `fields` list opts into custom text. Supported properties are `order`, `family`, `familyContext`, `commonGroup`, `genusCommonGroups`, `genus` and `groupDescription`. Family and genus names come from the bound probes. Supply optional context and group values on the override. Empty optional values are omitted. Genus rules take precedence. No field list means the exact frozen prompt. G08 retains its frozen pair.

The current pinned package has no custom field lists. Nothing new is activated. A future changed package requires explicit checksum review. The adapter validates custom prompt lengths with the local tokenizer and rejects over-budget text. The development workspace has no free-form profile authoring screen.

## Verification

Run `npm test -- --no-file-parallelism`, `npm run lint`, `npm run build` and `node scripts/check-workspace.mjs`. The Chrome check loads local packages and uses an isolated synthetic result and stub text response for interactions. It does not submit photographs, run an image encoder or measure accuracy.

For the R08.1 real-image regression, run `node scripts/check-scoring-independence.mjs` with the private local models and frozen Banded Kingfisher case 16 available. The disposable Chrome session runs one original photograph and one local text batch. It compares exact rankings, scores, prompts and automatic family membership across no label, Banded Kingfisher, Blue Pitta and cleared label. It also checks the raw F01, G04, C-V06.3, C-V08, B and prompt scores against the same worker embedding. No photograph leaves the browser.
