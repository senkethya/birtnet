# BirdNet — Development Guidelines
Document ID: BN-DOC-006 | Version: 1.0 | Date: 2026-12-14 | Status: proposed working baseline

## 1. Development method
Use sequential, finish-to-start tasks. Investigate relevant code and requirements first, finish a concise plan, implement only the task, test, fix, rerun relevant checks, review the diff, report and obtain approval before commit. Do not parallelize dependent tasks. Prefer a single capable coding agent and small prompts referencing repository docs. Avoid unrelated cleanup. Escalate unresolved business decisions, licensing problems and genuine blockers. Owner reviews feature behavior before moving on.

## 2. Engineering conventions
React + Vite + TypeScript, strict compiler settings; use package lockfile and a supported Node LTS version verified at setup. Candidate libraries: React Router, Tailwind, i18next, Vitest, Playwright, Dexie, vite-plugin-pwa; install only when needed. Use ESLint and consistent formatting. Use explicit named functions, focused services and dependency injection through composition rather than framework-heavy abstractions. Prefer pure functions for deterministic calculations. Separate UI state from domain policy. Avoid direct storage or model access from presentation. Keep errors actionable; no silent failure or remote inference fallback.

## 3. Repository conventions
`src/app` routing/composition; `src/modules/bird`, `identification`, `dataset`, `media` for feature boundaries; `src/infrastructure` adapters; `src/shared` truly shared UI/utilities/localization; `data/master`, `data/schemas`, `data/mappings` for versioned content; `scripts/data` validation/publishing; `tests` as appropriate. Add directories when needed, not empty scaffolding. Keep original source files in a private source archive and document locators. Do not commit large models or private photos. Use a manifest with exact artifact version, origin, checksums and license notices. Use fixtures with explicit synthetic or approved content labels.

## 4. Data and privacy
Validate JSON schema and references; use immutable UUIDs for verified taxon concepts. Do not infer absent Khmer names, occurrence or image rights. Maintain provenance and review status. Missing details and photos are acceptable. Local images remain on device, except explicit separate feedback shared by the owner/tester outside the application. Do not log raw photos or metadata. Never treat a prediction as a confirmed observation. Do not add telemetry, accounts, data collection or third-party trackers in Beta. Keep model and dataset versions separate; do not mix incompatible mappings.

## 5. Testing and quality gates
At initialization establish npm scripts for dev, build, lint, typecheck and test; choose one package manager (npm proposed). Unit-test domain rules and data validation, use adapter mocks for UI flows, run real-device tests for inference and offline behavior. Test failure paths: corrupt image, missing model, cancellation, storage eviction, incompatible manifest, no bird, unknown class, missing photos. Tests for 70% policy must cover 69%, exactly 70%, above threshold and empty results, with alternative results available. Use measured model scores, not assumed probabilities. Record actual command outputs and distinguish automated from manual checks. Avoid costly full-suite runs during tiny changes where targeted checks suffice; final release runs all established checks.

## 6. Definition of done
Acceptance criteria satisfied; diff limited to task; tests and build appropriate to change pass; known issues documented; no unrelated dependencies or secret/private assets; code reviewed for correctness, privacy and maintainability. Owner approves commit. No deployment or paid infrastructure unless separately authorized.
