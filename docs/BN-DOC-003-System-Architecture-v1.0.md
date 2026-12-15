# BirdNet — System Architecture

- Document ID: BN-DOC-003
- Version: 1.0
- Date: 2026-12-14
- Status: Agreed architecture baseline; implementation details subject to evaluation
- References: BN-DOC-001 Project Foundation; BN-DOC-002 Business Requirements V1 Phase A; BN-DOC-004 Database and Data Design

## BETA-01C.1 authority decision - 15 December 2026

The official taxonomy is eBird/Clements v2026. Resolve species identity through the versioned concept crosswalk and permanent BirdNet UUIDs. Keep recorded and potential occurrence evidence independent of taxonomic scope. The client data package must bind the same master, embedding manifest, row IDs, dimensions and matrix digest. An authority or concept change requires a new package and integrity pins. No runtime taxonomy lookup is required. [Release 0.2.0](research/BETA-01C.1-eBird-Clements.md) is local pending integrated checklist verification and rights clearance.

## 1. Purpose and scope

Build a mobile-first, multilingual bird directory and offline AI identification application for Cambodia and potential species. Identification remains free, without registration, email, location sharing or external AI inference APIs. Phase A is a static client application; observation collection, administration and server infrastructure belong to Phase B. Later versions introduce personal lists, alerts and paid birding intelligence.

This document supersedes earlier Next.js, Lambda and DynamoDB architecture proposals. It does not change the business requirements.

## 2. Architecture decision register

| ID | Decision | Baseline |
|---|---|---|
| AD-01 | Frontend | React, Vite, TypeScript |
| AD-02 | Application | Mobile-first PWA |
| AD-03 | Phase A backend | None |
| AD-04 | Master data | Versioned JSON, developer maintained |
| AD-05 | AI installation | Independent on-demand packages |
| AD-06 | Design | Modular, layered, interface-based |
| AD-07 | Future backend | Containerized REST API |
| AD-08 | Containers | Docker Engine and Docker Compose initially |
| AD-09 | Hosting | Provider-independent where practical; provider deferred |
| AD-10 | Future database | Self-hosted PostgreSQL |
| AD-11 | Inference | Local on-device inference |
| AD-12 | Distribution | Static hosting, object storage and CDN as appropriate |

PostGIS is a proposed future extension. Kubernetes is deferred. No managed database or AI compute service is required for Phase A. Backend language and framework remain undecided.

## 3. System context

```mermaid
flowchart TD
    Owner[Developer and content owner] --> Build[Validate and publish data and app]
    Build --> CDN[Static hosting / object storage / CDN]
    CDN --> Browser[React PWA on user device]
    Browser --> Directory[Directory and topography]
    Browser --> Workers[Local AI workers]
    Browser --> DB[(IndexedDB)]
    Browser --> Cache[(Asset and model caches)]
    Workers --> DB
    Workers --> Cache
    Browser -. online playback .-> Video[External video provider]
```

Photos and descriptions supplied for identification remain on the device in Phase A. External video playback requires connectivity and may expose ordinary connection metadata to the video provider. No observation collection or account backend is implemented.

## 4. Technology choices

| Responsibility | Technology / candidate |
|---|---|
| UI and build | React + Vite + TypeScript (approved) |
| Routing | React Router (proposed) |
| Styling | Tailwind CSS (proposed) |
| Localization | i18next (candidate) |
| PWA | Service Worker, web app manifest; vite-plugin-pwa candidate |
| Structured local data | IndexedDB; Dexie candidate |
| Assets | Cache Storage or compatible runtime-managed persistent cache |
| AI execution | Web Workers where supported; ONNX Runtime Web and Transformers.js candidates |
| Conversation and ranking | Application-owned TypeScript logic |
| Data tooling | TypeScript or Python |
| Testing | Vitest and Playwright candidates |
| Future API/database | Docker Compose, PostgreSQL |

Specific library versions, runtime compatibility, model licensing and browser capabilities must be verified in proof-of-concept tasks before production selection. No library named here is automatically approved for redistribution.

## 5. Layered modular architecture

Presentation invokes application use cases. Application services coordinate domain rules and ports. Domain models and rules remain independent of React, browser storage and particular AI models. Infrastructure implements ports; the composition root wires adapters. Avoid direct JSON, IndexedDB or inference calls from page components. Prefer explicit, named, testable methods and focused modules over large all-purpose services.

| Module | Responsibilities |
|---|---|
| bird | Browse, filter, search and display species |
| taxonomy | Classification and occurrence status |
| identification | Image use case, candidate ranking, score display policy |
| chatbot | Intent, traits, conversation state, questions and grounded answers |
| topography | English terminology, illustrations and labels |
| media | Photo/illustration fallbacks, external video references |
| dataset | Manifest, validation, local dataset loading and updating |
| settings | Language and installed package management |

Illustrative ports (not final source code):

```ts
interface BirdRepository {
  findAll(): Promise<BirdSpecies[]>;
  findById(id: string): Promise<BirdSpecies | null>;
  search(criteria: BirdSearchCriteria): Promise<BirdSpecies[]>;
}
interface ImageIdentificationEngine {
  initialize(): Promise<void>;
  identify(image: ImageInput): Promise<IdentificationResult[]>;
  dispose(): Promise<void>;
}
```

JSON and IndexedDB adapters implement bird-data access; an API adapter can be introduced later if necessary. Keep image inference, text embeddings, intent recognition, entity extraction, candidate ranking, question selection and response generation independently testable. A mock model adapter supports deterministic tests. Avoid unnecessary abstraction beyond actual module boundaries.

### Proposed repository layout

```text
birdnet/
  src/
    app/                 # composition, routing, application shell
    modules/
      bird/ taxonomy/ identification/ chatbot/ topography/ media/ dataset/
    infrastructure/
      persistence/ ai/ cache/ network/
    shared/
      components/ localization/ utilities/
    configuration/
  data/
    sources/ master/ schemas/ mappings/
  public/
    datasets/ illustrations/ images/   # published assets or references
  scripts/
    data/ validation/ ai/
  tests/
  docs/
  AGENTS.md
  THIRD_PARTY_NOTICES.md
```

Large models and original photographs should not be committed unnecessarily to the source repository. Use versioned distribution assets.

## 6. Data publication and offline operation

Phase A uses one authoritative JSON master, validates it and produces a versioned read model for the client. BN-DOC-004 defines the logical model. No independent database master is maintained. Permanent species IDs are used across descriptions, media, profiles, embeddings and model mappings.

| Resource | Local storage |
|---|---|
| App shell | Service Worker cache |
| Species, descriptions and traits | IndexedDB |
| Embeddings | IndexedDB or versioned binary storage |
| AI models and runtime assets | Cache Storage or compatible persistent runtime cache |
| Photos and illustrations | Cache Storage |
| Language/settings | LocalStorage or IndexedDB |
| External video files | Not cached or hosted by BirdNet |

Use separate versions for schema, taxonomy, datasets, media, models and embeddings. Manifest entries identify compatibility and dependencies. Proposed implementation: download into staging, validate schema, checksums and references, activate a complete compatible release atomically, and retain the previous usable version on failure. Do not mix incompatible model mappings or embeddings. Cache eviction, storage quotas, interrupted downloads and unsupported browsers need explicit handling. Offline readiness must reflect actual installed assets; it cannot be guaranteed indefinitely by a browser cache.

### Package policy

Core application and bird catalogue load first. Bird knowledge is available locally after download. Photo AI and text AI are independently downloaded when needed, with clear size and installation status. Topography and photo assets can be cached on demand; uncached content must have a useful fallback. Provide removal of optional model packages and recovery after missing assets. A directory user must not be forced to install AI models.

## 7. AI behavior and execution boundaries

Photo flow: one photo → manual crop → preprocessing → local inference → model label mapping → ranked species candidates → result display policy. If top score is below 70%, show up to five candidates; otherwise show candidates at or above 70%, up to five. Allow alternative matches and rejection. Score threshold is configurable and subject to calibration; scores are not necessarily probabilities. Unknown and non-bird inputs require evaluation rather than forced identification.

Text flow: English/Khmer input → intent and trait extraction → conversation state → semantic and structured profile matching → candidate ranking → useful follow-up question or grounded response. Rules and source data remain application-owned. A local LLM is optional, not a dependency. BN-DOC-005 will evaluate models, language strategies, score calibration and hardware performance.

Run expensive work away from the UI thread where feasible; support cancellation, initialization status, resource disposal and graceful failure. No remote inference fallback. Exact hardware acceleration and worker strategy remain subject to testing.

## 8. Multilingual, media and education design

English and Khmer UI and chatbot support; localization separated from domain IDs. Missing localized content may fall back to English with indication. Scientific names are language-independent. Topography terminology and explanations are English only, while internal Khmer aliases may support the chatbot.

Media records distinguish original photos, licensed photos, AI illustrations and placeholders. Never portray an illustration as evidence. Videos are external URLs or supported embed containers, not uploaded video files. Proposed topography design: reviewed unlabelled illustrations with independently maintained SVG labels and arrows, organized by level and region. Reuse terminology IDs across the guide and identification profiles. Interaction details remain design proposals.

## 9. Deployment and future infrastructure

Phase A: Vite production build deployed to static hosting with HTTPS. Use object storage/CDN for model and media distribution as needed. Configure SPA deep links and asset cache headers; evaluate search indexing and pre-rendering separately. Do not provision a backend prematurely. Account for domain, bandwidth, storage and deployment charges; no AI inference API fee does not mean zero hosting cost.

Phase B proposed deployment:

```text
Linux VPS
  Docker Compose
    reverse proxy / TLS (Nginx candidate)
    BirdNet REST API
    PostgreSQL (persistent volume)
    background worker (only when needed)
  external database backups
```

Keep the database private, expose only required HTTPS endpoints, use least-privilege database roles, secret management, migrations, security updates, resource monitoring and tested off-host backups. A persistent volume is not a backup. A single VPS is a single failure domain; high availability and database separation can follow actual demand. Docker and PostgreSQL avoid separate software licensing fees under applicable terms, but infrastructure and maintenance still cost money. PostGIS is a candidate for geospatial reports, not a Phase A dependency.

PostgreSQL becomes the authoritative dataset source after a validated migration, publishing JSON for offline clients. Preserve IDs. Observations, optional email verification, designated reviewers and media rights belong to Phase B. User management, checklists, wish lists, notifications, premium reports and payment are later scope. Protect sensitive location data and contributor privacy.

## 10. Verification and release gates

- Directory, search, deep links and missing-media states work on mobile and desktop.
- Offline restart works for installed packages; failure, eviction, partial updates and removal are handled.
- AI runtime adapters are replaceable; UI and business logic do not import concrete model implementations unnecessarily.
- No photo or chat input is transmitted to an inference service; verify network behavior.
- Photo score policy, model mapping and unknown/rejection behavior are tested.
- English and Khmer flows evaluated separately; topography English-only.
- Data versions and references are validated; licenses and notices retained.
- Follow sequential investigation, plan, implementation, testing, fixes, final testing, review and commit.

## 11. Open decisions

Production AI models and exact versions; supported mobile devices and quantitative performance targets; Khmer language strategy; score calibration; final deployment provider, cost and backend framework; PostGIS adoption; SEO strategy; exact cache/package implementation; final topography interaction design. These are not blockers to documenting the architecture but require later evaluation. No application, infrastructure or model benchmark has been implemented by this specification.
