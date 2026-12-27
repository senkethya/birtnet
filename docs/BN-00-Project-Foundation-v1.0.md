# BirdNet — Project Foundation

Document ID: BN-DOC-001  
Version: 1.0  
Date: 2026-12-14  
Status: Baseline draft for owner review

**[BirdNet Beta UI Baseline 1.0](Beta-UI-Baseline-1.0.md)** records the owner-accepted interface, editorial limitations and outstanding release checks. Deployment remains pending.

## 1. Purpose
Build a mobile-first bird knowledge and identification application for Cambodia. Identification is free for everyone, without registration or external AI inference APIs. The project also provides practical experience in local AI engineering.

BirdNet is a working name; review potential confusion with the existing BirdNET project before public launch.

## 2. Business model
Free bird directory, photo identification and description-based identification for all users, regardless of future subscription status. Voluntary observations build a historical database. Future paid products may include detailed birding hotspots, access directions, seasonal reports and birding intelligence. Sensitive wildlife locations must remain protected even for paying users.

## 3. Version 1 scope
### Bird directory
- English, Khmer and scientific names; taxonomy and families.
- Owner's photographs, descriptions, physical characteristics, habitat and behaviour.
- Search, filters, species details and responsive interface.

### Photo identification
- Capture or upload a photograph; run a pretrained model locally.
- Present up to five candidate species and allow comparison and selection.
- Link candidates to species details; handle unknown species and non-bird images.
- Support offline inference after required assets are downloaded.

### Description identification
- Accept natural language descriptions of colours, body parts, size and behaviour.
- Combine semantic search with structured traits and candidate ranking.
- Maintain conversation context, ask useful follow-up questions and show matching species.
- No external AI inference API or mandatory local LLM.

### Observation contribution
After identification, optionally invite the user to contribute. Identification must never require an email or location.

| Field | Requirement |
|---|---|
| Observation ID | Generated |
| Species ID | Required, user selected |
| Contributor email | Required for contribution only |
| Observation date | Required |
| Observation time | If known |
| Observation location | Required |
| GPS coordinates | If available |
| Photograph/evidence | Optional |
| Identification method | Recorded automatically |
| Model version and score | Recorded where applicable |
| Verification status | Required |
| Contribution consent | Required |
| Submission timestamp | Generated |
| Future user ID | Nullable |

Use the actual observation location, not the current device location by default. Extract EXIF metadata locally when available and ask the contributor to confirm it. Explain that contributed data may support commercial reports and future checklist recovery. Keep email private. Index a normalized email for future account association. Verify email ownership before allowing historical claims; unverified historical submissions require review rather than automatic attribution. Email verification in V1 remains undecided.

Distinguish AI-suggested, user-confirmed and expert-verified records. Do not equate model scores with verified sightings. Provide duplicate detection, rate limiting and review controls. Protect sensitive species and nesting locations. Future reports should distinguish observation frequency from abundance and account for observation effort where possible.

### Data maintenance
Initially use developer-managed imports for species, photographs, traits, embeddings and observation review. A full admin application is not required for the first release.

## 4. Proposed architecture
| Component | Candidate technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS |
| Mobile/offline | PWA, service worker |
| Local data | Static JSON, IndexedDB |
| Image model | BioCLIP candidate |
| Image runtime | ONNX Runtime Web |
| Text model | MiniLM candidate |
| Text runtime | Transformers.js |
| Vector matching | TypeScript, cosine similarity |
| Conversation | Custom conversation engine |
| Observation API | AWS Lambda |
| Observation storage | DynamoDB |
| Asset hosting | S3, CloudFront |
| Future training | Python, PyTorch |

Separate UI, domain models, services, repositories, image recognition, semantic search, conversation and ranking engines. Model files and species embeddings are versioned local assets. Most browsing and identification should require no backend call. Observation submission requires connectivity; offline submission behaviour is to be specified.

Model selection is provisional. Evaluate Cambodian species accuracy, unknown-image handling, download size, runtime memory, mobile compatibility and licensing. Prefer permissive commercial-use and redistribution rights (MIT/Apache 2.0); verify exact weights, conversions, dependencies and notices. Use only appropriately licensed photographs and training data. No custom training is required initially.

## 5. Development milestones
| ID | Milestone |
|---|---|
| BN-00 | Requirements and architecture |
| BN-01 | Project initialization and foundation |
| BN-02 | Bird data structure and import |
| BN-03 | Bird directory UI |
| BN-04 | Image AI proof of concept |
| BN-05 | Production image identification |
| BN-06 | Semantic search proof of concept |
| BN-07 | Description chatbot |
| BN-08 | Observation collection |
| BN-09 | Offline support and optimization |
| BN-10 | Security, testing and deployment |

Complete milestones sequentially: investigation → planning → implementation → testing → fixing → final testing → code review → commit. Avoid unnecessary parallel implementation and unrelated refactoring. Develop locally before provisioning AWS.

## 6. Repository documentation
```text
birdnet/
  AGENTS.md
  README.md
  THIRD_PARTY_NOTICES.md
  docs/
    business/ (overview, requirements-v1, roadmap)
    architecture/ (overview, database-design, application-structure)
    ai/ (ai-architecture, model-registry, model-evaluation, licensing-policy)
    development/ (coding-guidelines, testing-guidelines, development-workflow)
    tasks/
  src/
  public/
  scripts/
  tests/
  infrastructure/
```

Notion is the proposed business decision reference; Git is the technical implementation reference; ChatGPT Library holds reference copies. Maintain versioned documents and reconcile changes before implementation.

## 7. Future releases and exclusions
V1 excludes registration, passwords, personal checklists, wish-to-see lists, notifications, subscriptions, payments, social features, custom model training and premium reports.

V2 introduces accounts, historical observation recovery, personal checklists, wish-to-see lists and alerts for relevant observations. V3 introduces birding hotspots, seasonal intelligence, directions and paid reports. Exact release boundaries remain provisional.

## 8. Learning objectives
Local inference, computer vision, preprocessing, embeddings, vector similarity, context-aware ranking, conversation state, quantization, model evaluation and eventual fine-tuning. Understand each model's inputs, outputs and limitations before production integration.

## 9. Document register
| ID | Document | Status |
|---|---|---|
| BN-DOC-001 | Project Foundation | Baseline draft |
| BN-DOC-002 | Business Requirements V1 | Next |
| BN-DOC-003 | System Architecture | Pending |
| BN-DOC-004 | Database and Data Design | Pending |
| BN-DOC-005 | AI Architecture and Model Evaluation | Pending |
| BN-DOC-006 | Development Guidelines | Pending |
| BN-DOC-007 | Implementation Roadmap | Pending |

## 10. Open decisions
Public project name; V1 email verification; exact AI model selection and licenses; initial dataset maintenance process; detailed acceptance criteria and privacy/retention rules. The architecture and milestones are proposals pending detailed specifications. No implementation or infrastructure provisioning is claimed by this document.
