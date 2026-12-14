# BETA-00 — Project initialization
Status: Ready for coding agent; no implementation performed yet.

## Objective
Initialize a minimal React + Vite + TypeScript repository for BirdNet. Establish development checks and a mobile-friendly shell. Do not implement directory data, AI or backend yet.

## Read first
Root AGENTS.md; BN-DOC-003 architecture; BN-DOC-006 guidelines; BN-DOC-007 Beta roadmap. Read only relevant parts of other specs.

## Task
1. Inspect existing repository, tooling, Node version, git status and existing documentation. Do not overwrite user changes. If repository empty, scaffold Vite React TS in place, preserving docs. Choose a supported Node LTS compatible with selected Vite version; verify versions against package requirements. Use npm unless existing repo uses another manager.
2. Configure strict TypeScript, ESLint and unit test tooling (Vitest candidate). Lock dependencies. Provide scripts for dev, build, lint, typecheck, test (non-watch). Minimal root shell, navigation placeholders for Directory and Identify only; make clear they are not implemented. Use accessible mobile layout. Do not add large libraries not needed for initialization.
3. Add one smoke test for shell and document local setup/run commands in README. Ignore secrets, build artifacts, original photos and large model files. No backend, Docker, PostgreSQL, AI runtime/models, service worker or dataset implementation in this task.
4. Run install/build/lint/typecheck/test as available, fix task-related failures, rerun and review diff. If dependency access blocked, report actual blocker and commands not run. Do not pretend verification succeeded.

## Acceptance
- Existing docs preserved; minimal app builds and renders.
- Scripts run successfully or concrete blockers reported; smoke test exists.
- No out-of-scope feature, remote inference or paid infrastructure.
- Report changed files, dependency decisions, commands/results, limitations and whether each criterion passed. Stop; do not start BETA-01 or commit unless asked.
