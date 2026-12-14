# BirdNet Beta

BirdNet is a mobile-first field guide for birds of Cambodia. BETA-00 provides
the React shell only. Directory and Identify are disabled placeholders.

## Local development

Use Node.js 22 LTS (22.12 or newer in the 22.x line) and npm.
This setup was initialized with Node.js 22.19.0 and npm 10.9.3.

From the repository root, run `npm ci` to install the locked dependencies,
then `npm run dev` and open the local URL printed by Vite.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check source and configuration with ESLint |
| `npm run typecheck` | Check the app, tests and Vite configuration with strict TypeScript |
| `npm test` | Run the shell smoke test once with Vitest |
| `npm run build` | Type-check and build static assets in `dist/` |

## Project scope

Read [AGENTS.md](AGENTS.md) and the [Beta roadmap](docs/BN-DOC-007-Beta-Roadmap-v1.0.md)
before starting work. Each milestone requires review before the next begins.
Model selection remains open. Keep secrets, original photographs, private
source documents and model binaries outside the repository.
