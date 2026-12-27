# BirdNet Beta UI Baseline 1.0

The owner accepted the Beta interface. This checkpoint freezes that implementation on top of Pre-V1 commit `96d812d35ad35ca5b5559b49ea68fe3b9dbc21f9`. Biological review and deployment approval remain open. The two public workflows are Directory and local single-photo Identify. About supplies project information.

## Accepted behaviour

| Work | Accepted scope |
|---|---|
| BR-08 | Bilingual About, direct navigation at `/about`, catalogue counts and founder-photo fallback. |
| BR-09 | Educational Identify, visual comparison, original prediction reliability and progressive disclosure of 2, 5 and 10 suggestions. Match scores express visual similarity. The experimental reliability estimate has no full-catalogue validation. |
| BR-10 | Family and genus navigation, related species, search and filters, permanent species links, return state and attributed galleries where approved media exist. |
| [BR-11.1](research/BR-11.1-Species-Knowledge.md) | [Alpha.1](../data/species-knowledge/V1.0.0-alpha.1/manifest.json) consolidates all 711 UUIDs, earlier evidence, unresolved conflicts and prompt provenance. |
| [BR-11.2 delivery](../data/species-knowledge/V1.0.0-alpha.2/README.md) | [Alpha.2](../data/species-knowledge/V1.0.0-alpha.2/manifest.json) retains alpha.1 AI and appearance objects. The [Pied Avocet amendment](../data/master/name-corrections.json) supplies the owner-corrected Khmer name without changing the frozen master. |
| [BR-11.3](research/BR-11.3-Editorial-Review.md) | Local development preview on details and Identify. Review supports filtering, prior values, references, field-level draft feedback, review flags and JSON export. Save before switching records. Export local drafts before clearing site data. |
| BR-11.3.1–3 | Stable paired photo frames, aligned desktop columns, suggestions first below photos on mobile, attribution, zoom, arrow navigation and a bottom bar tied to the original prediction. Sticky shared navigation, language and theme controls, permanent educational guidance and compact Crop and Identify shortcuts. |

On Identify, either Crop control opens a modal over the same comparison. Cancel or Escape preserves results. Applying a changed selection invalidates prior predictions and may shorten the page. Original files stay local. The interface supports English and Khmer and follows light, dark or system preferences.

## Editorial boundary

The 0.2.2 catalogue has 658 recorded and 53 potential species. All 711 remain available in the public directory and current official recognition population. The amended projection has 634 preferred Khmer names and 77 gaps. Keep historical 0.2.3 research occurrence metadata separate.

All 711 alpha.2 accounts have publication approval set to false. Six kingfisher accounts have owner review, six reference-checked drafts await review and 699 compiled accounts still need individual review. Only 26 have structured similar-species distinctions and seven have voice information. Resolve the 15 historical differences and six shared diagnostic pairs, review Khmer guidance and complete translations, biological checks, citations and publication permissions. Development preview content and pending photos are private. The production projection checked at this checkpoint has no gallery photos.

## Reproduction and release gates

Follow [Pre-V1](Pre-V1-Checkpoint.md) and its [asset inventory](pre-v1-assets.json). Use the locked Node dependencies. Restore the INT8 encoder, 0.2.2 text matrix and R15.5 baseline matrix separately before preparing AI assets. The seven local installation files total 316,966,662 bytes here. They include four JSON inputs. The browser also needs the matching ONNX Runtime Web files, sufficient storage and explicit installation. A shell-only build cannot verify offline identification.

Keep optional licensed media, source PDFs, owner backups, research packages, Python environments and generated outputs outside Git. The duplicate review archive and extraction match the six canonical alpha.2 delivery files. Use the versioned data directories in Git. Historical alpha.1 reconstruction requires the original private inputs and Windows checkout line endings for the taxonomy labels, P9 registry, finalSelection.ts and p9.ts. Preserve the original source hashes.

Before distribution, confirm identity and licence clearances in [third-party notices](../THIRD_PARTY_NOTICES.md), approve the exact media and text, inspect the release bundle, verify HTTPS routing, storage, installation, offline restart and performance on target devices. Keep the development server private. Any invited preview needs independently enforced access controls and cache isolation. No deployment, publication or external backup is part of this checkpoint.

## Verification record

- Full local run passed 145 Vitest tests, 101 AI Python tests and 14 data Python tests, ESLint, TypeScript and the production build.
- Run `tools/ai/.venv/Scripts/python.exe -B -X utf8 scripts/data/validate_catalogue.py`, then the [alpha.1 reconstruction and validation commands](research/BR-11.1-Species-Knowledge.md#reproduction-and-verification). The in-memory rebuild matched. All 144 registered prompt positions matched and the builder checked 711 profiles. The editorial tests verify the alpha.2 schema, UUIDs, statuses, taxonomy, AI objects and publication flags.
- Chrome checks in `scripts/check-br10.mjs`, `scripts/check-br11.mjs` and `scripts/check-identify-layout.mjs` covered navigation, six species details, editorial save/reload/export, two languages, two themes, responsive geometry and crop interactions. The Identify check used fixed predictions with the existing reliability function. No new recognition benchmark or real-device acceptance run was performed.
- The build contained 711 unique directory records. Checks found no editorial account payload, feedback export, review API or research endpoint in the public JS and JSON. The seven local AI inputs matched their sources. No recognition, calibration, ranking or frozen research files changed.
