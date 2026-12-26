# BR-10 — Taxonomic navigation and related species

## Explore the catalogue

Search by a species name or a scientific or common group name. The family and genus menus also have their own search boxes. Tab to a menu, press Enter, type a name, then Tab to an option and press Enter. Escape closes the menu. Selecting a family limits genera to that family and clears an incompatible genus. Selecting the all option clears that level. Reset clears every filter.

Open a family or genus on a card or detail page to explore its complete Cambodian catalogue membership. Such links intentionally drop search, occurrence and photograph restrictions. Counts beside a group include its full membership. The results count reflects all active filters. Recorded and potential refer to catalogue occurrence, independent of recognition eligibility.

The hash stores UUIDs and non-default filters. Share the URL directly or refresh to restore it. The detail route carries the directory query so its Back link and related-species pages retain the starting filters. Pagination and scroll are kept in memory when returning to the same list.

- Kingfishers — `#directory?family=64273f09-612a-4744-8edb-71f5b666b9e1`
- Alcedo — `#directory?genus=6a9ee671-02f0-4790-93fd-4974a00d2dde`
- Other supported keys are `query`, `occurrence`, `photos` and `sort`.

The detail sidebar moves below the main content on narrow screens. It shows every other member of the genus, then up to six members of other genera in the family in catalogue order. The family link includes the current bird. Single-member genera show a localized explanation. BirdSummary and BirdNames retain existing thumbnails, credits, placeholders and multilingual species names. The current production build has no approved gallery photographs, so it displays placeholders. Existing development media rules still apply.

## Data and editorial review

The directory projection follows species → genusId → familyId in `data/master/birds.json`. Membership and recorded/potential counts are computed from the catalogue. No identity, scientific name, occurrence or AI input was edited.

English names for all 93 families were taken from Cornell Lab of Ornithology’s [eBird taxonomy v2026](https://api.ebird.org/v2/ref/taxonomy/ebird?version=2026&fmt=csv). The local CSV matched the master source record `ebird-2026` by SHA-256. Each family scientific name matched a single FAMILY_COM_NAME among species rows. For example the source uses “Owls” for Strigidae. Source ID and digest are preserved in `data/taxonomy-names.json`. The existing [taxonomy review](BETA-01C.1-eBird-Clements.md) records pending redistribution and commercial clearance. This feature makes no new licensing determination.

The display dictionary accepts optional en and km labels keyed by existing family or genus UUID. For each taxon use a reviewed label in the selected language, then English. Genera lacking recognized labels inherit the family display name. Scientific names remain visible. No verified standalone genus labels were found for the 352 genera. All 93 family and 352 genus Khmer labels await editorial review. Research prompt vocabulary and species translations were excluded from group names.

## Verification

Run from the repository root using the existing dependencies and Chrome.

```powershell
npm test -- tests/App.test.tsx tests/directory.test.ts tests/species-detail.test.tsx tests/taxonomy.test.ts tests/Suggestions.test.tsx tests/official.test.ts tests/treeResearch.test.ts tests/reliability.test.ts
node scripts/check-br10.mjs
npm run build
```

40 targeted tests passed. TypeScript, affected ESLint and production build passed. The emitted directory contains 711 unique species UUIDs, 93 families and 352 genera. Tests compare identities, parents, scientific names and occurrence against the master and check every related list for exclusions and duplication.

| Group | Total | Recorded | Potential |
|---|---:|---:|---:|
| Catalogue | 711 | 658 | 53 |
| Alcedinidae | 12 | 11 | 1 |
| Alcedo | 3 | 2 | 1 |
| Muscicapidae | 56 | 45 | 11 |

Chrome checked name search, menu keyboard controls, compatible and incompatible filters, reset, UUID links, refresh and history. Blue-eared Kingfisher has two genus relatives and six additional family links. Banded Kingfisher has no other catalogue member in its genus. The larger Muscicapidae list expanded to 56. English and Khmer, light and dark themes, desktop and 360 px mobile emulation were exercised. Directory navigation requested no model or research assets. Physical devices and other browser engines were not tested.

The existing `node scripts/check-r177.mjs` Chrome regression also passed. Official Identify and Research agreed on all 711 species scores and rankings across four original images and one crop. BR-09 progressive selection and R17.7 applicability checks passed.
