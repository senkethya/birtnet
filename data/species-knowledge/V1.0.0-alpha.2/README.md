# BirdNet Species Knowledge V1.0.0-alpha.2 — private review

This package is a review candidate, not a fully researched or publication-approved field guide. It is intended to enable review of all 711 records in the real UI in one pass. Do not replace alpha.1 or mark all 711 species biologically complete.

## Content

- `species.json`: 711 species, with an assembled account for each. Twelve kingfishers have new original source-informed accounts; six were approved in chat by the owner and six need review. The other 699 are assembled from existing knowledge only (14 earlier source-informed drafts, 685 unverified drafts). Missing sections are still missing. No independent review of the 699 was performed.
- `schema.json`: schema 1.1.0; adds `human.fullSpeciesAccountStatus` and allows null printed-page/number provenance for a direct owner-supplied Khmer name.
- `manifest.json`: coverage, source and artifact checksums, preservation checks, owner approval evidence and limitations.
- `editorial-coverage.csv`: per-species status and missing-section indicators.
- `merge-conflicts.json`: original pending conflicts retained; no occurrence changes or AI diagnostic changes.

The Pied Avocet preferred Khmer name is owner-provided: ជើងទៀនចំពុះង. No other name, taxonomy, occurrence, AI or appearance object was modified. Previous human data remains in alpha.1; for non-kingfishers existing human fields are byte-equivalent as JSON values, apart from the added assembled account/status. Publication approval is false for every species. Source IDs for new kingfisher accounts resolve in `references.draft`.

## Suggested Codex integration task — BR-11.2 private review

1. Read AGENTS.md and existing BR-11.1 docs. Verify alpha.1 checksum and the new package checksums before integration. Put the files in `data/species-knowledge/V1.0.0-alpha.2/`. Preserve alpha.1 and all research data. Do not modify the frozen prompt profiles or ranking behaviour. Sync the owner-provided Khmer name to the authoritative catalogue source through its existing name data workflow; ensure that no AI prompt or scientific identity changes.
2. Make the selected dataset available in the existing species detail and Identify page through a private/editorial preview mode; retain normal public content and production recognition. Use a single data adapter joined by UUID. Never let preview flags change recognition candidates. Render the fullSpeciesAccount as text, not HTML. Use the existing individual habitat, behaviour and variant fields to avoid duplicate rendering. Render existing related species and comparison candidates as alternatives to inspect, not as verified confusion diagnoses; distinguish source-confirmed comparisons from candidates. Preserve field-mark details and citations. Show source links and editorial status clearly. Do not display empty sections as if confirmed. Where an account is compiled from incomplete data, clearly label it as an existing draft.
3. Use English descriptions initially. Preserve existing Khmer names and localized controls; clearly label English fallback, do not generate Khmer translations. The owner may review and correct data later. Provide a simple review view/filter for all four account statuses, missing content, and a copy/export feedback action with species UUID, proposed changes and review notes. Do not grant publication approval from UI reads.
4. If preparing a closed friend review deployment, use access enforced by the host/server (invite or authentication), not a hidden URL or client-only switch. Do not publish publicly or upload private photos, research caches, raw evaluation images, secrets or models not licensed for redistribution. Use authorized public-facing catalogue media and retain attribution. No external sharing until owner approves the actual access setup.
5. Verify all 711 identities and existing catalogue functionality, 12 enriched accounts, 699 draft labels, owner Khmer correction, preserved AI data, reference links, missing states, responsive bilingual UI and light/dark modes. Run targeted tests, TypeScript, affected lint and build; report gaps. No commit or push without separate owner authorization. Do not claim full biological coverage.

## Remaining content work

The 699 compiled records still need individual source research and editing. Work by family, with accurate descriptions, distinguishing field marks, Asia-relevant age/sex distinctions, comparative identification, habitat, behaviour and citations. Do not infer Cambodia-specific status or abundance from overseas sources, do not invent missing facts, and do not silently edit AI prompts. No need to block private review on completing every optional field. Present final coverage by section and independently reviewed record count, not only non-null account texts.
