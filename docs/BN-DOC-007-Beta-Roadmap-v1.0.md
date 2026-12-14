# BirdNet — v0.1 Beta implementation roadmap
Document ID: BN-DOC-007 | Version: 1.0 | Date: 2026-12-14 | Status: proposed working baseline

## 1. Release objective
Test real demand for a Cambodian bird directory and free offline-capable photo identification, and establish a measured baseline for the first pretrained model before considering replacements or training. Invite the owner's birding circle for feedback in short release cycles. Two public features only. This roadmap narrows BN-DOC-002 Phase A for Beta; BN-DOC-003 and BN-DOC-004 remain architectural and logical data baselines.

## 2. Beta requirements
- Directory: recorded and potential Cambodian species, English/scientific name, Khmer name where verified, short English description where available, owner-supplied photographs, default placeholder, name search and detail/gallery page. Distinguish potential status; missing content does not block a species. Use reviewed originals or licensed assets only. English and Khmer interface. No full descriptions, videos, topography or detailed traits UI yet.
- Identification: one locally selected photo, manual crop, correct orientation, preview, local inference, ranked candidates, links to known species pages and option to reject. If top comparable score <70%, show up to five; otherwise show candidates >=70%, maximum five; allow alternative matches. Threshold configurable and dependent on score semantics. Explicit uncertainty and non-bird/unknown handling; no forced confirmation. On-demand model install, size/progress, offline after compatible assets installed; no AI API, login, email, location or server upload.
- No chatbot, observations, admin, PostgreSQL/Docker backend, premium reports, public contribution endpoint or automated analytics. Future architecture remains available. The AI Lab is developer-only, not a third public feature.

## 3. Sequential milestones
| Task | Deliverable | Exit gate |
|---|---|---|
| BETA-00 | Repository/bootstrap and development checks | App builds, tests/lint/typecheck run; owner review |
| BETA-01 | Minimal schema and reconciled species catalogue | Versioned taxonomy authority selected; source counts reconciled, stable IDs, unresolved cases flagged; verified minimal records and fixture tests |
| BETA-02 | Basic list/search/detail/gallery | Mobile layout, placeholders, locale behavior and data links tested |
| BETA-03 | Image model investigation | Exact candidate artifacts, license/redistribution, inputs/outputs, runtime and mapping documented; owner selects first candidate |
| BETA-04 | Local AI Lab proof of concept | Real local inference with known photos; no external API; model version and raw scores recorded |
| BETA-05 | Public upload/crop/results UI | Crop/orientation, mapping, score policy and failure cases tested |
| BETA-06 | Model reliability baseline | Held-out labelled test results, device measurements, error analysis and owner decision |
| BETA-07 | Offline readiness and package management | Cold offline reload after installation, cache loss and recovery tested |
| BETA-08 | Small-circle Beta release | Release checks, license review, feedback instructions, no unresolved critical issues |

BETA-03 may be brought forward by explicit owner decision if model feasibility becomes the primary risk. Do not wait for full descriptions or photo coverage. No production data claims from synthetic fixtures.

## 4. Feedback and iteration
Invite a small group first. Ask whether the directory is useful, whether they could identify their birds, what failed and whether they would return. Collect aggregate counts manually: testers invited, respondents, successful attempts, uncertain/wrong attempts, repeated use reported, common device and usability issues. Counts are self-reported and not representative of the whole market. No hidden tracking. Share model version and a standard feedback template from BN-DOC-005-A. Owner prioritizes errors and feature requests, releases a small improvement, and repeats evaluation on the frozen baseline plus new independent examples. No need to train or replace a model solely because a few photos fail.

## 5. Release decision
Owner approves model choice and minimum accuracy/performance targets after initial measurements; do not invent target results. Resolve major privacy/license/offline failures before external release. Market testing and model validation are separate: interest is not evidence of accuracy. Release only when actual supported devices and limitations are stated. No hosting purchases during initial development.
