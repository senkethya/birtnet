# BirdNet — coding agent instructions

## Scope and authority
Read `docs/BN-DOC-007-Beta-Roadmap-v1.0.md`, the applicable task and `docs/BN-DOC-006-Development-Guidelines-v1.0.md` before coding. Consult BN-DOC-001–004 only as needed for the task. The Beta roadmap narrows release scope; it does not replace the approved architecture or logical data design. If requirements conflict, report the conflict rather than guessing.

Beta delivers exactly two public features: basic bird directory and local single-photo identification with manual crop. No chatbot, topography, observation submission, accounts, backend, database server, analytics tracking or training pipeline. Feedback is collected externally by the owner initially.

## Workflow
Investigate → plan → implement → test → fix → final test → review → report → commit only when explicitly requested. One task at a time; do not begin the next task. Read existing code first; keep diffs targeted. No unrelated refactoring, dependency upgrades or speculative abstractions. Do not start parallel agents. Use named, explicit, testable functions/classes; keep business logic out of React components. Avoid complex inline callbacks and unnecessary anonymous implementations. Use TypeScript strict mode and validate external data at boundaries.

## Architecture
React + Vite + TypeScript; mobile-first PWA. Layered modules, repository ports and independent inference adapters. JSON master, IndexedDB read store when needed; no server in Beta. Permanent species UUIDs, never names/array indices/model classes as identity. Preserve taxonomy and legacy provenance. AI runs locally; no external inference fallback or photo upload to server. On-demand model assets and explicit offline readiness. English and Khmer UI; missing content clearly falls back to English. Do not fabricate data or publish unlicensed assets.

Use the shared BirdNames component for species in both languages. Always display English, available verified Khmer and italic scientific names together. Localize controls and descriptions independently. Preserve Khmer alternatives and PDF locators. Never infer a missing name or transfer a parent label across a split.

For UI changes, follow [BN-DOC-008 UI/UX Design Guidelines](docs/BN-DOC-008-UI-UX-Design-Guidelines-v1.0.md) and reuse the shared native CSS tokens and controls.

## Completion report
List changed files, decisions, tests actually run and results, failures/limitations, and acceptance criteria met. Never claim a test or model evaluation passed without evidence. Stop at task boundary. Do not commit secrets, private photos, unlicensed datasets or large model binaries. Do not provision cloud services or spend money without approval.

## Repository files
Track source, tests, lockfiles, approved catalogue data, explicitly labelled research inputs, frozen manifests, checksums and prompt provenance. Follow [the checkpoint guide](docs/Pre-V1-Checkpoint.md). Preserve pinned file bytes. Review new paths and staged sizes explicitly, including files already tracked. Never stage private media, credentials, local settings, model binaries, vector caches, bulk experiment exports, dependency trees or builds. Keep original inputs and frozen outputs backed up outside Git. Never overwrite a historical run during verification.
