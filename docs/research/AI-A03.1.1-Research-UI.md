# AI-A03.1.1 — Local research workspace

## Start

Use the existing Node installation and locked Python environment. From the repository root in PowerShell, with the staged BioCLIP release, AI-A02.1 inventory-2, review-1, control-4, traits-2, AI-A02.5 run-1 and [AI-A03.1](AI-A03.1-One-Shot-Recognition.md) frozen split and run-1 present, run the following.

```powershell
tools/ai/.venv/Scripts/python.exe -B tools/ai/a03_ui.py --previews
npm run dev -- --host 127.0.0.1
```

Open **AI Research** at `/research/identify` on the printed local origin. Keep the development server private. The normal model installation applies to that origin. Approve installation if needed. Select a JPEG, PNG or WebP, optionally crop, then press **Identify**. Repeat after changing the photo or applying a different crop. Edits clear the previous case, so export first.

Preparation reads cached embeddings without invoking a neural network. The optional preview flag reads the six selected original files and creates metadata-stripped WebP thumbnails up to 320 pixels. Omit it to skip generation. Existing previews remain available. The UI never substitutes a catalogue thumbnail for a missing reference.

## Compare and investigate

- Original BioCLIP ranks 623 eligible UUIDs. The research worker returns all matches and the single image vector. Normal Identify still returns five matches. Switching between pages reloads the application. Changing settings inside the workspace reuses the current result.
- Choose [V02](AI-A02.5-Characteristic-Representations.md) (default 50%) or one-shot (75%). Each weight is remembered independently in tab session storage when available. The only blend is (1 − w) × taxonomy + w × selected evidence.
- Retrieval starts at 20. Only covered slots inside that original shortlist can swap, with taxonomy order breaking ties. Other rows keep their original score and rank. Individual cosines are shown for all six covered species, including those outside the shortlist. A dash means unavailable. Scores are uncalibrated. Combined scores are comparable for ordering only within movable slots.
- Display starts at 50. Sorting changes the view of the first N enhanced results. Choose All to inspect 623. Positive movement means the candidate rose. Times measure encoder execution and cached reranking separately, excluding table rendering.
- Choose a table species to inspect approved English prompts and its frozen reference. Search expected species across all 711 birds. Ineligible species have no rank. Increasing retrieval can admit a missed eligible candidate, but a fixed uncovered winner still cannot move.
- Export downloads schema 1 JSON with original file SHA-256, crop in original oriented pixels, timestamp, package metadata, settings, expected UUID, notes, conditions, timings and all 623 results. Reference IDs are photo digests. No file path, image pixels or vectors are exported. Keep downloads private. No feedback is sent or learned.

## Assets and checks

Ignored folder `tools/ai/outputs/ai-a03-1/private/` contains vectors.json (57,750 bytes including 12 base64 Float32 vectors, descriptions and metadata), six optional previews (68,086 bytes total) and queries.json (204,232 bytes for tests only). The Vite development handler allows loopback requests for the package and hashed previews only. The browser checks package SHA-256, model revision, encoder, matrix, master, catalogue version, species identities, dimensions and norms. A changed package requires review of the pinned checksum. No research files belong under public.

```powershell
npm test
npm run lint
npm run build
node scripts/check-research.mjs
node scripts/check-browser.mjs --built (Import-Csv tools/ai/outputs/ai-a03-1/split.csv)[38].path
```

The cached parity test skips without the local package. With it, all 49 Python queries reproduced the 623-species taxonomy ordering and all seven configurations (343 rankings at retrieval 10). Chrome also reproduced the two enhanced Top-10 orders with identical cached inputs for Blue Pitta #38. Live Chrome WASM inference on the source file differed from native cached taxonomy scores by up to 0.00227 absolute. All ten E04 positions agreed on this photo. This single browser check does not establish general inference parity or accuracy.
