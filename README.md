# BirdNet Beta

BirdNet is a mobile-first field guide for birds of Cambodia. Identify runs BioCLIP 2 locally in a browser. Directory is still unavailable.

## Local development

Use Node.js 22 LTS (22.12 or newer in the 22.x line) and npm.
This setup was initialized with Node.js 22.19.0 and npm 10.9.3.

From the repository root, run `npm ci` to install the locked dependencies,
then `npm run prepare:ai` to copy the approved local assets and
`npm run dev -- --host 127.0.0.1` to open the local app. Select **Load model** to begin.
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
