# BirdNet Beta

BirdNet is a mobile-first field guide for birds of Cambodia. Identify runs BioCLIP 2 locally in a browser. Directory searches the local catalogue independently of the AI model.

**[BirdNet Beta UI Baseline 1.0](docs/Beta-UI-Baseline-1.0.md)** records the owner-accepted interface, editorial limitations and outstanding release checks. Deployment remains pending.

## Local development

Use Node.js 22 LTS (22.12 or newer in the 22.x line) and npm.
This setup was initialized with Node.js 22.19.0 and npm 10.9.3.

From the repository root, run `npm ci` to install the locked dependencies,
then `npm run dev -- --host 127.0.0.1` to open the local app. Select **Directory**
or open `/#directory`. Search by English, scientific, verified Khmer or unambiguous
historical name. Sort by eBird sequence or English name and combine family,
occurrence and photo filters. The list shows 40 species at a time.

Select a species or open `/#directory/<species-uuid>` using its catalogue ID.
Use browser Back or **Back to directory** to restore the current list. Choose a
thumbnail to change the preview. Open the preview for the large image, use
the zoom controls and scroll to pan. Arrow keys change photos and Escape closes
the viewer. Direct links opened in a new tab start with default directory filters.

Use the [content enrichment workflow](docs/research/BETA-03D.1-Content-Enrichment.md)
to validate and import sourced descriptions, conservation assessments and structured profiles.

Vite generates the directory from the checked-in master and reads the optional
[BETA-03A media package](docs/research/BETA-03A-Photo-Processing.md) under
`private/bird-media`. Restart Vite after regenerating it. Only loopback development
can show pending photos. Static builds require APPROVED status, photographer,
copyright and licence for each image. The primary photo appears first when
eligible, otherwise the first eligible image is used. Missing photos use placeholders.
Keep the build local pending [rights clearance](THIRD_PARTY_NOTICES.md).

For **Identify**, run `npm run prepare:ai` to copy the approved local AI assets
and follow the [offline installation instructions](docs/research/BETA-02C-Offline-Installation.md).
Use **Install model** to approve the displayed download. The first **Identify**
request initializes the model automatically. Use the production build for offline restarts.
You can identify the full image immediately or open the crop dialog from **Crop photo** or the photo overlay. Drag any
corner to resize freely and drag inside the rectangle to move it. With a handle
focused, arrow keys adjust one original pixel and Shift with an arrow adjusts ten.
**Reset crop** expands the draft to the whole image. **Cancel** or Escape discards
draft changes. **Apply crop** updates the preview and clears stale matches.
**Edit crop** reopens the original with the selection intact. **Use original**
removes the crop. Press **Identify** to run the current selection.

Cropping stays in memory. The worker decodes the original with EXIF orientation,
clips at integer source pixels, then runs the same resize, centre crop and
normalization. A wide or tall selection can still lose content at the edges during
model preprocessing. Keep the bird near the centre. The original 64 MP limit
still applies because the browser must decode the entire file.

Run `node scripts/check-identify-layout.mjs` for Chrome checks of the modal crop editor,
comparison and navigation. It uses fixed predictions and writes local screenshots.

See [BETA-01F](docs/research/BETA-01F-Browser-Inference.md) for required assets,
browser verification and measurements. Keep the staged build local.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check source and configuration with ESLint |
| `npm run typecheck` | Check the app, tests and Vite configuration with strict TypeScript |
| `npm test` | Run the UI and identification tests with Vitest |
| `npm run build` | Type-check and build static assets in `dist/` |

## Project scope

Read [AGENTS.md](AGENTS.md) and the [Beta roadmap](docs/BN-DOC-007-Beta-Roadmap-v1.0.md)
before starting work. Each milestone requires review before the next begins.
Keep secrets, original photographs, private
source documents and model binaries out of Git.
