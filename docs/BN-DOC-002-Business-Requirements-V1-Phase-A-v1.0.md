# BirdNet — Business Requirements: V1 Phase A

- Document ID: BN-DOC-002
- Version: 1.0
- Date: 2026-12-14
- Status: Consolidated requirements baseline for owner review
- Parent: BN-DOC-001 — Project Foundation v1.0

## 1. Purpose and scope

Provide a mobile-first bird directory and free AI-assisted identification for Cambodia, including potential species. The application is also a practical AI engineering learning project. Identification must not require registration, email, location sharing, subscription or external AI inference APIs. Use pretrained models locally; custom training is not required. The directory and identification should work offline once their required assets have been downloaded. Internet-dependent external videos are an exception.

Phase A includes the bird directory, species details, multilingual support, photo identification, description chatbot and bird topography reference. Phase B covers observations and administration and will be specified separately. Future paid birding reports, detailed hotspots and access directions must not restrict free AI identification.

## 2. Functional requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
|---|---|---|
| BR-01 | Geographic coverage | The directory includes the owner's list of recorded Cambodian species and potential species. Photo identification defaults to resolved recorded entries corroborated by the eBird Cambodia field checklist. Users may opt in to resolved owner-listed potential species. Potential species are clearly distinguished and not represented as confirmed country records. |
| BR-02 | Complete bird directory | Every species in the approved list is browsable even without a photograph. Users can search names and filter by family and occurrence status; results link to species details. Missing photographs display a placeholder or reviewed, clearly labelled illustration. |
| BR-03 | Language support | The application supports English and Khmer initially, with extensibility for more languages. UI and chatbot support both languages. Scientific names remain unchanged. Missing translations must not break display; fallback behaviour is proposed for architecture review. BR-14 is English only. |
| BR-04 | Species details and media | Display available species information, photographs and gallery. External videos use a reusable player container or external link; no video files are hosted by the application or S3. Missing media does not prevent use of the page. |
| BR-05 | Photo identification | Accept one photo at a time, from upload or camera where supported. Allow manual crop and local inference. Rank matching species, apply the score display policy, link to species details and allow alternative matches or rejection. |
| BR-06 | Description chatbot | Accept English and Khmer descriptions, retain conversation context, ask useful follow-up questions and present ranked candidate species. Also answer general bird knowledge questions grounded in the approved dataset. Acknowledge unsupported or uncertain answers. |
| BR-14 | Bird Anatomy & Topography | Provide an English-only educational page with illustrations, clear arrows pointing to anatomical regions, correct names and definitions, and multiple levels of detail. Users can access the reference without registering. |

### 2.1 Directory and species details (BR-01–04)

**Permanent name display rule (BR-03, BETA-03A.1).** Directory entries, identification results, future species details and checklists always show English first, verified Khmer when available, then the scientific name. Changing language affects interface labels and localized descriptions only. Omit missing Khmer without a label or translation. Search all these names, verified alternatives and unambiguous historical names in either language. Retain alternative Khmer names for future details. See [the reconciliation and owner review](research/BETA-03A.1-Khmer-Bird-Names.md).

Proposed detail fields: English, Khmer and scientific names; family and taxonomy; recorded/potential status; main photo and gallery; general description; identification characteristics; male, female and juvenile differences where applicable; habitat, behaviour, diet, conservation status, migration/residency, general Cambodian distribution and similar species. External video and bird sound references are optional. These fields describe the intended content; incomplete records remain publishable. Exact observation coordinates and access directions are outside Phase A.

Media must distinguish original photographs, appropriately licensed third-party photographs, AI-generated illustrations and placeholders. Illustrations must be reviewed for anatomical and plumage accuracy, labelled as illustrations and excluded from photographic evidence and model training/evaluation by default. The owner supplies the initial species list and original content. Third-party media requires appropriate rights.

### 2.2 Photo identification (BR-05)

1. User uploads or captures a single image and optionally crops it.
2. Application preprocesses the image and runs the downloaded model locally.
3. Map candidates to permanent species IDs and apply [Cambodian eligibility](research/BETA-01C.2-Cambodian-Eligibility.md) before scoring. Exclude unsupported recorded entries, unresolved mappings and unknown IDs in every mode. Keep owner-classified potentials opt-in and visibly labelled even where eBird lists the species. Clear previous results on mode change. Rank the eligible scores in descending order.
4. Show the first three eligible suggestions or fewer if fewer exist. Allow expansion to the full ranked list of up to five and collapse without rerunning identification. Keep ties in model order. Never confirm a species automatically.
5. Show all available names, a permitted primary thumbnail or placeholder and a Match score. Flag potential species for expert verification. Link to details by permanent UUID and restore the photo, crop, results, expansion and loaded session on return. “None of these match” returns to photo selection or cropping locally without collecting feedback.
6. Handle unavailable models, invalid images, no bird, unknown/out-of-catalogue species and insufficient evidence without presenting a forced identification. Exact rejection mechanisms require evaluation.

A Match score expresses visual similarity. Display nonnegative cosine similarity as a percentage with one decimal place. It gives no calibrated probability of correct identification. Do not apply score thresholds or normalize across candidates. Label negative similarity in words and invalid values as unavailable. Test candidate mapping, ordering, ties, empty results and fewer than five candidates. Multi-photo identification is deferred.

Before installation or retry, show the remaining download size in MiB. Show measured byte progress and a separate verification state. Only integrity-checked installations can be used.

### 2.3 Description chatbot (BR-06)

The user can describe visible characteristics, refine a previous description, correct earlier answers, compare candidates and ask general bird questions (e.g. habitat, diet, migration, distribution, sex or age differences). The chatbot must distinguish identification from knowledge queries, use the approved bird dataset, and avoid inventing facts or precise birding locations. It should explain candidate matches, distinguish potential species, ask one useful question at a time when needed, avoid repeating answered questions, and accept unknown answers. Missing or uncertain traits must not automatically eliminate a candidate. The user may stop or restart an identification.

Acceptance scenarios: a description of a black woodpecker with a red head returns plausible candidates; a later answer about belly colour refines the same search; a correction replaces an earlier trait; unsupported facts receive an explicit unavailable response; non-bird questions are redirected; English and Khmer scenarios are evaluated separately. No external inference service is used. Identification quality must be measured on representative local examples.

Proposed technical direction (not an approved implementation): intent recognition, entity/trait extraction, semantic search, structured trait matching, conversation state, candidate ranking, discriminative follow-up questions (information gain), and response generation. Start with small local models and deterministic rules; evaluate a local LLM only if useful. English MiniLM is not assumed to support Khmer adequately. Multilingual model choice and language processing remain open.

### 2.4 Bird Anatomy & Topography (BR-14)

Topography means external bird body-part terminology, distinct from taxonomic classification. This feature teaches users how to describe birds accurately. English terminology and explanations only, regardless of the application's selected language.

| Proposed level | Example content |
|---|---|
| Basic | Crown, eye, bill, throat, back, wing, breast, belly, flank, rump, tail, leg, toes |
| Detailed | Forehead, nape, lores, ear coverts, supercilium, eye-ring, malar stripe, mantle, scapulars, wing coverts, tertials, undertail coverts, mandibles |
| Advanced | Open wing above/below, primaries, secondaries, alula, axillaries, tail feathers, bill and foot types, plumage patterns, feather structure |

Illustrations must point clearly to the correct anatomical region, with readable labels on mobile and desktop. Definitions must be accurate and reviewed. Proposed design: AI-generated unlabelled illustrations plus manually verified SVG arrows and labels, interactive terms, region and level selectors, zoom and term search. These interaction details are proposals, not mandatory scope unless approved. Reuse a shared terminology dataset (stable term ID, English label, region, level, definition, aliases) for the guide, chatbot and species traits. Khmer aliases may be needed internally for chatbot understanding without translating the guide itself. Offline access should be supported after asset download.

## 3. Data and identity principles

The species list changes infrequently. Phase A should use versioned JSON as the authoritative dataset, with validation and locally cached distribution. Do not maintain independent JSON and database masters. A future database may become authoritative with JSON generated as a published read model. This is the proposed architectural direction to confirm in BN-DOC-003.

Each species must have a permanent internal ID, independent of scientific/common names, array positions or AI class indices. The same ID is referenced by media, traits, embeddings, model mappings, future observations, checklists, wish lists, notifications and reports. UUIDs are proposed; taxonomy identifiers, synonyms, taxonomic splits/merges and migration rules require detailed design. Preserve recorded and potential status. The owner's list is required before the final data schema/import mapping can be validated.

Version dataset schema, taxonomy, model files, model label mappings, embeddings and media independently where practical; a description change should not require downloading an entire vision model again. Validate references and compatibility before publishing. The exact storage and cache implementation belongs to architecture.

## 4. Non-functional requirements

- Mobile-first, accessible interface with usable desktop layout; no account required for Phase A.
- Local inference for photo and text identification; no per-identification AI API fees. Photos and descriptions must not be sent to external inference providers.
- Offline directory and AI functionality after the necessary assets are installed; clearly communicate download requirements, storage limitations and unsupported devices. External videos require connectivity.
- Evaluate model size, memory, response time, identification accuracy, unknown-image behaviour and English/Khmer quality on representative devices. Numeric performance targets are not yet approved.
- Verify exact model weights, conversions and dependencies permit commercial use and redistribution, since future reports may generate revenue. Keep required license notices. Prefer permissive licenses; no specific model is approved yet.
- Do not publish sensitive wildlife locations. Maintain data provenance and distinguish AI predictions from verified information.
- Keep development incremental: investigate, plan, implement, test, fix, final test, review, commit. Avoid unrelated work and premature cloud provisioning.

## 5. Deferred requirements: Phase B and later

| ID | Deferred area | Recorded decision or open item |
|---|---|---|
| BR-07 | Contributor email | Email required for voluntary observations, not identification. Verification is optional; verified identity is stronger for future attribution. Unverified records must not be automatically claimed solely by matching an email. |
| BR-08 | Manual observation submission | To be decided in Phase B. |
| BR-09 | Observation fields | Location, date/time, species and email are intended; full form, evidence and consent rules to be finalized. |
| BR-10 | Location collection | Current GPS, EXIF, map and manual entry were proposed; confirm actual observation location. Details deferred. |
| BR-11 | Administration | Scope, access and data management workflow deferred. |
| BR-12 | Observation verification | Owner or designated reviewers only; distinguish AI suggested, contributor confirmed and verified observations. |
| BR-13 | Public observation access | Detailed free/premium access policy deferred; sensitive wildlife locations protected. |

Future photo contributors must declare that uploaded photographs belong to them and grant appropriate permission for the intended use. Ownership declaration does not eliminate infringement risk. Separate permissions for public display, reports and training, consent records and copyright dispute/removal process are proposed for Phase B; do not implement now. Future registration, historical observation remapping, personal checklists, wish-to-see lists, alerts, subscriptions, reports and payments are excluded from Phase A.

## 6. Release acceptance and open decisions

Phase A is complete when the approved bird list is browsable, media fallbacks work, English/Khmer core functions are usable, photo results follow the agreed score policy, the chatbot demonstrates grounded multi-turn identification and knowledge answers, the English topography page provides accurate labelled illustrations, and local/offline inference is tested on supported devices. No observation or administration feature is required for Phase A release.

Open items for subsequent specifications: public product name; actual species list and taxonomy source; language fallback/content translation completeness; exact data schema and stable ID policy; model selection, licensing, calibration and device support; chatbot language strategy; topography illustration/interaction design; measurable quality and performance targets. Detailed species field list and proposed UI enhancements remain subject to owner review. No production model or infrastructure has been selected by this document.

## 7. Next document

BN-DOC-003 — System Architecture: module boundaries, JSON-first publishing and caching, local AI execution, bilingual UI/data design, model and dataset lifecycle, media handling, topography rendering, deployment and testing strategy. Detailed data design and model evaluation follow in BN-DOC-004 and BN-DOC-005.
