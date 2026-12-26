# BirdNet pre-V1 checkpoint

This snapshot consolidates the pending work after 5b75be3 on main. It includes V07/V08 and R08–R17 research, official recognition and the R15.5 freeze, native and diagnostic prompts, the BN Final Selection Helper, R17.7 reliability, About, BR-09 Identify and BR-10 navigation. Historical reports describe their original state. The current public app uses all 711 R15.5 rows. R12 is an archived comparison. The public catalogue stays at 0.2.2 with 658 recorded and 53 potential. The frozen 0.2.3 research overlay has separate occurrence metadata. Never copy its master into data/master.

## What belongs in Git

- Track application and tool source, tests, documentation, dependency locks, approved data and explicitly labelled research definitions. Root C-V09 and C-V10 files and R15–R17 inputs are versioned source material. Research-only or draft fields confer no publication approval. R17.2 supplies 16 preserved research profiles and 695 drafts to development tools.
- Keep the UUID taxonomy display dictionary, src/app/p9.json, the 0.2.2 embedding manifest, R12 mapping, R15.5 baseline mapping, manifest, frozen catalogue, policy, per-vector provenance and image hash index. cache.json here contains hashes only. Frozen JSON and CSV byte identity matters. Preserve .gitattributes rules.
- Only the reviewed exceptions in .gitignore under tools/ai/outputs are source or frozen metadata. These include Kingfisher, R14 and R17.5 scripts, the HTML **template**, and R16 prompt provenance. Never force-add the whole outputs or private tree. Inspect git diff --cached, git ls-files -ci --exclude-standard and file sizes before future checkpoints.
- Exclude models, generated vectors, evaluation exports and rendered HTML, images, private originals, credentials, environment files, dependency and build trees. The historical BR-08 patch is redundant with the integrated About source and stays local. Third-party source snapshots, local reconciliation scratch scripts and caches stay local. Do not discard them with git clean.

## Fresh checkout on Windows

Use Node 22.12+ in the 22 series or a supported LTS from package.json. From the repository root run `npm ci`, `npm test`, `npm run lint` and `npm run build`. The directory, About and shell build without external AI files. Asset-dependent tests skip when inputs are absent. A successful shell build alone does not establish offline identification readiness.

Restore the following three exact files from the owner's private pre-V1 backup into tools/ai/outputs. See [the external asset inventory](pre-v1-assets.json) for byte lengths and SHA-256. Verify before copying to the public staging directory.

- beta-01e-int8/bioclip2-image-int8.onnx — original local INT8 image encoder.
- bioclip2-0.2.2/text.f32 — original BirdNet text matrix required by the installer.
- r15.5/baseline.f32 — 711 × 768 official-compatible vectors, 675 published and 36 experimental.

```powershell
$assets = Get-Content docs/pre-v1-assets.json -Raw | ConvertFrom-Json -AsHashtable
foreach ($file in $assets.Keys) {
  if ($assets[$file].purpose -ne 'Identify / prepare:ai') { continue }
  if (!(Test-Path -LiteralPath $file) -or (Get-FileHash -LiteralPath $file).Hash -ne $assets[$file].sha256) {
    throw "Missing or mismatched $file"
  }
}
npm run prepare:ai
npm run build
npm run dev
```

prepare:ai assembles exactly seven files in public/local-ai using the three restored binaries, data/master/birds.json and manifest.json, and two tracked output JSON files. Never copy all research output into public. Browser installation is opt-in. The browser pins parsed JSON and raw binaries in src/infrastructure/release.ts. Keep a backup of the working package before rebuilding. No AI assets or photos are fetched automatically by this setup.

## Research restoration and preservation

The inventory lists selected critical artifacts by repository-relative path, role, size and digest. It is a verification list, not a backup. Restore the complete original tree when historical reproduction matters. The following folder sizes are logical bytes including any tracked metadata.

| Location | Bytes | Purpose and recovery |
|---|---:|---|
| tools/ai/outputs/r12 | 4,470,635,523 | Pinned TreeOfLife snapshot, R12 mapping and official vectors. Restore the private Hub tree or use the [R12 procedure](research/R12-Official-BioCLIP-Integration.md) at its pinned revision. |
| tools/ai/outputs/r14 | 77,438,362 | Frozen labels, image embeddings, scores and comparisons. Restore before R15 work. Historic R14 scoring scripts expect R12-era release paths. Use a separate historical sandbox and never overwrite the current public assets. |
| tools/ai/outputs/r15.5 | 6,431,361 | Frozen mapping, hashes, cases and replay. Restore R15.2–R15.4 intermediate files and follow [R15.5](research/R15.5-Recognition-Baseline.md) only in an isolated copy. R15.2 now reads the pinned R12 archive. |
| tools/ai/outputs/r16.4 | 312,969 | Native prompt package and test cases. Preserve all R16.6 and R16.7 text.npy files paired with their prompt-provenance.json. The P1–P9 helper validates individual vector hashes. |
| tools/ai/outputs/r17.2/R17.2-species-knowledge-input-711.json | 7,273,412 | Original generated knowledge consolidation input. Keep alongside the separately tracked draft and review sheet. |
| tools/ai/outputs/r17.5 | 58,061,216 | Confidence evidence, 388 labelled cases, raw scores, image inventory, thumbnails and HTML. Restore the original snapshot. [R17.5](research/R17.5-Individual-Prompt-Performance.md) describes script order. A new scan changes the population. |
| tools/ai/private/characteristics | 4,604,946 | Owner V06–V08/R11 inputs. Preserve original wording privately along with private/research and editor exports. |
| private/bird-media | 29,289,129 | Local variants and rights metadata. Keep private/photos.json, originals and the media UUID manifest together. |

Also back up tools/ai/models, tools/ai/outputs/ai-*, v05*, v06*, v07, v08, comparison, r09–r11 and all later run directories. The development server maps specific files in vite.config.ts and scripts/data/researchTree.ts. Restore ai-a03-3/private including reference thumbnails, stage overlays, V07/V08 and R11 packages, r16.4/native.json, r12/official.f32, the pinned global snapshot and R16 prompt vectors before testing the full workspace. The three Identify binaries alone do not enable all research tools.

Use [the Python setup](../tools/ai/README.md) with the Windows CUDA lock, then install requirements-r12.in in that same isolated environment following R12. For regeneration follow BETA-01C through E, BETA-03A.1 and R12 through R15.5 in separate output locations. GPU, tokenizer, software, source and image-decoder differences can prevent byte-identical regeneration. Compare digests before accepting regenerated files. The local R15.5 manifest SHA-256 is `8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983`. Never relax verification to accept drift.

Use two encrypted backup copies on separate media with one off-site. Preserve original D:/birdnet-photos and D:/birdnet-test-data trees, owner PDFs, rights, local corrections, splits and private outputs before any rescan. Export browser-local editor revisions, packages, prompt sets, comparisons and scoreboard data separately before changing browser profiles or clearing storage. Git cannot recover them. Verify restore checksums periodically. The audit verified local availability only. No external backup was made. Existing licensing and publication limitations in THIRD_PARTY_NOTICES.md and taxonomy documentation still apply.

## Checkpoint verification

Full local suite passed 142 Vitest tests, 101 tools/ai and 14 scripts/data Python tests, lint, TypeScript and production build. Chrome checks used scripts/check-br10.mjs and scripts/check-r177.mjs. Both Identify and Research agreed across 711 candidates for four existing photographs and one crop. A clean staged export with an offline npm cache passed installation, 127 tests and the production build, with 15 local-asset tests skipped. No new recognition study was run.
