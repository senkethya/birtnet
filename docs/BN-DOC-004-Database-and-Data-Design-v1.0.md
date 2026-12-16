# BirdNet — Database and Data Design

- Document ID: BN-DOC-004
- Version: 1.0
- Date: 2026-12-14
- Status: Approved logical design; physical schema and data consolidation pending
- References: BN-DOC-002 Business Requirements V1 Phase A; BN-DOC-003 System Architecture

## 1. Purpose and boundaries

Maintain a consistent bird knowledge dataset for the directory, photo identification, natural-language chatbot and English topography guide. Human-readable descriptions and machine-readable identification profiles are separate representations linked to the same permanent species ID. Phase A uses versioned JSON as the master; future PostgreSQL administration will publish the same client-facing read model. Do not implement server tables, observations or accounts in Phase A.

## 2. Logical design decisions

| ID | Decision |
|---|---|
| DD-01 | Permanent UUID identifiers |
| DD-02 | Taxonomic hierarchy: class, order, family, genus, species |
| DD-03 | Subspecies supported |
| DD-04 | Independent localized records |
| DD-05 | Structured, multiple anatomical and general identification traits |
| DD-06 | Profiles for sex, age, season, morph and optional subspecies |
| DD-07 | Independent media records |
| DD-08 | Shared standardized terminology and dictionaries |
| DD-09 | Research references and review status |
| DD-10 | JSON initial master |
| DD-11 | PostgreSQL future master |
| DD-12 | Missing information permitted; do not invent facts |
| DD-13 | Independent schema and content versioning |

## 3. Source inventory and consolidation policy

Historical inventory before BETA-01C: `Illustration eBirds of Cambodia 666 with List v4.pdf` and `birds.json`. The PDF is the primary legacy catalogue reference; the JSON is a secondary prototype reference. Prior investigation reported main numbering to 666 and additional numbering to 54 (720 potential entries before reconciliation, not a verified species count). The legacy JSON contains four prototype records, including duplicated image links and incorrect reused descriptions. Preserve originals unchanged; do not assume their information, IDs or media associations are correct. Khmer extraction/encoding requires visual review. Taxonomic inconsistencies and occurrence status require verification. The approved v6 source supersedes the v4 estimate for the current master.

The owner selected eBird/Clements v2026 as primary authority for dataset 0.2.0, schema 2.0.0. Retain AviList v2025b as the historical authority for the 707 previous records. See [migration decisions](research/BETA-01C.1-eBird-Clements.md) and [licensing limits](../THIRD_PARTY_NOTICES.md). Preserve source spellings, source locators, legacy IDs and alternative names. Confirm recorded versus potential species with the owner and appropriate evidence; a model prediction must never promote occurrence status.

## 4. Entity catalogue

| Entity | Purpose / core fields |
|---|---|
| TaxonomyOrder | UUID, class reference, scientific name, taxonomy reference |
| TaxonomyFamily | UUID, orderId, scientific name |
| TaxonomyGenus | UUID, familyId, scientific name |
| BirdSpecies | UUID, genusId, scientificName, canonical English name, slug, occurrenceStatus, taxonomyStatus, references, timestamps |
| BirdSubspecies | UUID, speciesId, scientificName, regional notes, sources |
| BirdName | Species reference, language code, name, preferred/alias status, source |
| BirdDescription | Species reference, language code, sectioned content, sources, review status |
| IdentificationProfile | UUID, speciesId, optional subspeciesId, sex, age, season, morph, traits, sources, review status |
| ReferenceTerm | Stable ID, category, label, aliases, definition, region/level as applicable |
| BirdMedia | UUID, speciesId, optional profileId, media type, storage or external reference, rights metadata |
| BirdDistribution | Species/subspecies reference, general region, occurrence notes, source |
| BirdConservation | Species reference, assessment status, assessment authority/date, source |
| BirdSimilarSpecies | Related species IDs, distinguishing features, sources |
| TopographyIllustration | Illustration ID, asset reference, view, term label/anchor mappings, review status |
| DataSource | Stable ID, title, authority, URL or original file/page, version/date, access date, usage notes |
| AIModelMapping | Model/version, output label/index, taxonomy concept and species ID mapping |
| DatasetManifest | Release/schema versions, component versions, compatibility, files and integrity metadata |

Class Aves may be represented as a shared root rather than a separate collection. Exact required fields, enums and serialization rules will be finalized in JSON Schema. No database DDL is approved yet.

## 5. Taxonomy and identity

Hierarchy: Aves → Order → Family → Genus → Species → Subspecies. Each independently identified taxon has a permanent internal UUID; reference vocabulary uses stable semantic keys. Never derive identity from array index, mutable name, URL slug or AI model class index. Retain IDs on ordinary name changes. Species splits and merges require explicit concept mapping and review rather than reusing an old ID for a different taxon. Preserve aliases and redirect old slugs as applicable. External identifiers are namespaced by authority and version.

The active catalogue has 711 species (658 recorded, 53 potential) in 0.2.2. Pied Avocet has a new UUID and a 2026 occurrence source independent of the 0.1.0 crosswalk. externalReferences contains ebirdCode, sourceId, avibaseId, conceptSourceId and sequence. Sequence is release-specific. The taxonomyHistory array preserves legacy IDs, names, references and transitions. SAME_CONCEPT retains the UUID. SPLIT, MERGE and CONCEPT_CHANGE point to new UUIDs for changed limits. SOURCE_CORRECTION moves evidence while retaining the historical species identity. A historical parent can have multiple targets and must never resolve as an exact alias for one child. The crosswalk only lists active Cambodian targets.

Use occurrenceEvidence for owner confirmations independent of the legacy section. Store a broader PDF row once and preserve the parent connection through history. A target may have no direct legacy row when separate owner evidence supports it. Changes to names and taxonomy should be reviewed against the official concept identifier and data source snapshots.

Illustrative species record (not production data):

```json
{
  "id": "b0e9a0c2-5c54-4cf3-96ee-35ec5a8b1b41",
  "genusId": "a0c1b2d3-1234-4234-8234-123456789012",
  "scientificName": "Hydrornis cyaneus",
  "englishName": "Blue Pitta",
  "slug": "blue-pitta",
  "occurrenceStatus": "RECORDED",
  "taxonomyStatus": "PENDING_REVIEW",
  "legacyReferences": [],
  "externalReferences": [],
  "createdAt": "2026-12-14T00:00:00Z",
  "updatedAt": "2026-12-14T00:00:00Z"
}
```

Occurrence status: RECORDED (confirmed in Cambodia), POTENTIAL (plausible but not confirmed), UNCONFIRMED (reported but insufficient evidence). Keep occurrence, conservation, migration and taxonomy review status independent. The [dated Cambodia occurrence review](research/BETA-01C.2-Cambodian-Eligibility.md) is separate from the master and embedding package. Its UUID groups are bound to the validated master digest and versioned source snapshots. Default photo identification requires recorded owner evidence, regional eBird species coverage and a resolved mapping. Only the optional mode admits resolved v6 potential records, always labelled potential. Pending mappings, unknown IDs and unsupported recorded entries cannot be scored. New or disputed records require explicit review. Never rewrite catalogue status from checklist membership alone.

## 6. Localized names and descriptions

Dataset 0.2.2 adds Khmer BirdName records under existing schema 2.0.0. See [the source audit](research/BETA-03A.1-Khmer-Bird-Names.md). Each verified NFC name uses speciesId, languageCode km, name, preferred, reviewStatus VERIFIED, sourceId owner-v6, section, page, number and sourceScientificName. Match the full locator and printed scientific name to the species legacy reference. A printed number alone is ambiguous. Keep one preferred value when names exist. Index alternatives separately and never infer a split successor from a shared label.

Always display English, available verified Khmer and scientific names in both interface languages. These fields are independent of description selection. The names-only release preserves identity, taxonomy, occurrence groups and AI prompt inputs. Rebind linked manifests after checking the previous master and binary hashes. A change in AI inputs requires a separate compatibility review.

English canonical name and scientific name support core catalogue identity/display. Localized names and aliases are independent records; additional languages do not require new database columns. If canonical English name is repeated in published localized content, generate it from the authoritative field rather than allowing conflicting edits.

Description sections: overview, appearance, identification, sexual differences, juvenile plumage, habitat, behavior, diet, breeding, vocalization, distribution, migration/residency and similar-species notes. Language codes `en` and `km` initially. Missing translations may fall back to English with indication. Do not infer absent Khmer names.

Example logical localized record:

```json
{
  "speciesId": "species-uuid",
  "languageCode": "en",
  "overview": null,
  "appearance": null,
  "identification": null,
  "habitat": null,
  "behavior": null,
  "diet": null,
  "distribution": null,
  "sourceIds": [],
  "reviewStatus": "DRAFT"
}
```

Research original English descriptions using independently verified biological facts from suitable ornithological sources, e.g. Cornell Lab, eBird, iNaturalist, IUCN/BirdLife and owner observations. Check source usage rights before systematic acquisition or redistribution. Do not copy or closely rewrite proprietary guide text. Record citations and review status; translate approved content into Khmer gradually. Missing data is allowed. Catalogue completeness and descriptive completeness are different metrics.

## 7. Identification profiles and characteristics (DD-05 / DD-06)

A species has zero or more identification profiles. A profile can represent a specific sex, age, season, morph and subspecies combination, or shared characteristics. Every profile contains a list of characteristics, not a single trait. The matcher evaluates coherent profiles rather than mixing incompatible male, female or juvenile traits. Common traits may be reused when applicable; profile inheritance/override semantics require a precise schema rule before implementation.

| DD-05 sub-ID | Requirement |
|---|---|
| DD-05.01 | Multiple characteristics per profile |
| DD-05.02 | Multiple colours per body part |
| DD-05.03 | Multiple markings and patterns |
| DD-05.04 | Distinguish base colours from marking colours |
| DD-05.05 | Key feature designation |
| DD-05.06 | Standardized body part identifiers |
| DD-05.07 | Unknown/incomplete traits supported |
| DD-05.08 | Match within coherent plumage profiles |

### Approved illustrative structure

The following is a hypothetical bird, not a verified species description. IDs are illustrative placeholders; actual entity IDs will be UUIDs.

```json
{
  "id": "profile-uuid",
  "speciesId": "species-uuid",
  "subspeciesId": null,
  "sex": "MALE",
  "age": "ADULT",
  "season": "UNSPECIFIED",
  "morph": "UNSPECIFIED",
  "characteristics": [
    {
      "bodyPartId": "crown",
      "colorIds": ["red"],
      "baseColorIds": ["red"],
      "patternIds": [],
      "markings": [],
      "isKeyFeature": true,
      "notes": null
    },
    {
      "bodyPartId": "ear-coverts",
      "colorIds": ["yellow"],
      "baseColorIds": ["yellow"],
      "patternIds": [],
      "markings": [],
      "isKeyFeature": true,
      "notes": null
    },
    {
      "bodyPartId": "back",
      "colorIds": ["green"],
      "baseColorIds": ["green"],
      "patternIds": [],
      "markings": [],
      "isKeyFeature": false,
      "notes": null
    },
    {
      "bodyPartId": "throat",
      "colorIds": ["white", "black"],
      "baseColorIds": ["white"],
      "patternIds": ["streaked"],
      "markings": [
        {"patternId": "streaked", "colorIds": ["black"]}
      ],
      "isKeyFeature": true,
      "notes": null
    }
  ],
  "sourceIds": [],
  "reviewStatus": "DRAFT"
}
```

No arbitrary fixed limit on traits, colours or markings. The white throat with black streaks is distinct from a black throat with white streaks. Proposed normalization: where detailed base colours and markings are supplied, derive or validate aggregate `colorIds` and `patternIds` so they cannot contradict the detailed representation. Unknown is not equivalent to absent; distinguish explicitly observed absence, unknown information and known values in the final schema. A missing body-part record must not eliminate a candidate. A key feature is informative, not an absolute filter; usefulness depends on competing profiles and observation certainty.

General traits additionally cover body size/measurements, shape, bill shape, tail shape and behavior, with habitat and distribution as contextual evidence. Exact schemas for these non-colour traits are pending. Sex/age/season/morph vocabularies are to be standardized; examples include male/female, adult/juvenile/immature, breeding/non-breeding and dark/pale morphs. Species ranking should aggregate coherent profile matches without double-counting; exact scoring and information-gain algorithm belong to BN-DOC-005.

## 8. Reference vocabulary and topography

Shared dictionaries: body parts, colours, plumage patterns, bill shapes, tail shapes, body shapes, size categories, habitats, behaviors and diets. Stable IDs are language-independent. English labels and definitions serve the guide; aliases in English and Khmer serve language understanding. Do not equate ambiguous colloquial terms with a precise body part without context.

```json
{
  "id": "supercilium",
  "regionId": "head",
  "name": "Supercilium",
  "description": "A stripe of feathers above the eye.",
  "aliases": {"en": ["eyebrow", "eyebrow stripe", "stripe above eye"]},
  "detailLevel": 2
}
```

Topography guide remains English only. Proposed illustration metadata uses an asset ID, view and normalized label-anchor coordinates; manually review anatomical placement and generated illustrations. Basic, detailed and advanced levels cover external parts, wing/tail structure, bill/foot shapes and markings. Keep arrows/labels independent of the image where practical.

## 9. Media, provenance and rights

Media record fields: ID, species ID, optional profile ID, type, storage key or external URL, thumbnail, caption, copyright owner/photographer, license/permission, primary flag, review status and sources. Optional tags for view, sex, age and subspecies. Types distinguish original photograph, licensed photograph, AI illustration and external video; a placeholder can be a UI fallback. An illustration is not photographic evidence or default model training/evaluation material. No video files stored by BirdNet; supported external provider URLs or IDs only. Do not import legacy photo URLs as approved assets until association and rights are confirmed.

Each researched record or relevant section should retain source references, authority/version, access date and review state. Proposed lifecycle: imported → taxonomy verified → description/traits drafted → reviewed → published. Track these independently as appropriate, rather than assuming all records advance together. Future contributor photo uploads require ownership declaration and defined usage permission; separate public/report/training permissions and dispute handling are deferred to Phase B. A declaration alone does not eliminate infringement risk.

## 10. Master and published data layout

[BETA-03D.1](research/BETA-03D.1-Content-Enrichment.md) groups the knowledge collections below in one versioned `data/master/knowledge.json` component. It uses the existing BirdDescription, BirdConservation, IdentificationProfile, ReferenceTerm and DataSource design. Keep the base catalogue unchanged during content imports. The knowledge digest is independent and bound to the reviewed release.

```text
data/
  sources/original/
  sources/research/
  master/
    taxonomy/orders.json
    taxonomy/families.json
    taxonomy/genera.json
    taxonomy/species.json
    taxonomy/subspecies.json
    knowledge/names.json
    knowledge/descriptions-en.json
    knowledge/descriptions-km.json
    knowledge/identification-profiles.json
    knowledge/distribution.json
    knowledge/conservation.json
    knowledge/similar-species.json
    reference/body-parts.json
    reference/colors.json
    reference/patterns.json
    reference/bill-shapes.json
    reference/tail-shapes.json
    reference/body-shapes.json
    reference/habitats.json
    reference/behaviors.json
    reference/diets.json
    media/photographs.json
    media/illustrations.json
    media/videos.json
    sources.json
  schemas/
  mappings/
  manifest.json
```

Traits are nested within profiles in the master example; do not maintain a second independently edited characteristics file. Published read models may flatten or bundle fields for browser access. Separate downloadable packages and versions for content, media, model weights, label mappings and embeddings. Embeddings must reference species/profile/content IDs and the generating model, version, preprocessing and vector dimension. Regenerate affected embeddings when relevant source content or embedding model changes.

Proposed manifest metadata: release ID, schema version, taxonomy authority/version, component versions, file paths, checksums, sizes and compatibility dependencies. Exact serialization and atomic activation belong to schema and implementation tasks.

## 11. Relationships and future PostgreSQL migration

```mermaid
erDiagram
    TAXONOMY_ORDER ||--o{ TAXONOMY_FAMILY : contains
    TAXONOMY_FAMILY ||--o{ TAXONOMY_GENUS : contains
    TAXONOMY_GENUS ||--o{ BIRD_SPECIES : contains
    BIRD_SPECIES ||--o{ BIRD_SUBSPECIES : has
    BIRD_SPECIES ||--o{ BIRD_NAME : has
    BIRD_SPECIES ||--o{ BIRD_DESCRIPTION : has
    BIRD_SPECIES ||--o{ IDENTIFICATION_PROFILE : has
    IDENTIFICATION_PROFILE ||--o{ CHARACTERISTIC : contains
    BODY_PART ||--o{ CHARACTERISTIC : describes
    CHARACTERISTIC ||--o{ MARKING : contains
    BIRD_SPECIES ||--o{ BIRD_MEDIA : has
    BIRD_SPECIES ||--o{ OBSERVATION : receives
```

A profile may reference a subspecies; media may reference a profile. Characteristics and markings can each have multiple colours. Physical tables may use normalized relationships or validated JSONB where appropriate; decide after query patterns are known. PostgreSQL migrations must preserve UUIDs and historical taxonomy mappings. Validate imported records, foreign keys, counts and a regenerated client dataset before switching the authoritative source. Future observation records reference the same species IDs; contributor email, optional verification, consent and review rules will be specified separately. PostGIS remains a proposed extension for future geographic queries.

## 12. Validation and dataset acceptance

- Unique IDs; stable across repeated imports; all required references resolve; no taxonomy cycles or orphaned records.
- Valid names, language codes, occurrence statuses and taxonomy concept mappings; ambiguous records flagged rather than silently corrected.
- Subspecies and profile references belong to the same parent species.
- Profile traits, colours, markings and patterns use approved dictionary IDs; detailed and aggregate fields remain consistent.
- Missing data stays explicitly unknown; candidate matching tests distinguish missing from contradiction.
- Media associations and rights verified; AI illustrations labelled; external videos only.
- Source provenance and review state retained; unreconciled legacy records not presented as verified facts.
- Compatible schema, dataset, embeddings and model mappings; deterministic validation and publication.
- Full approved catalogue browsable even when photographs or descriptions are absent.

## 13. Sequential data work plan

| Task | Outcome |
|---|---|
| DATA-01 | Inventory original sources and known defects |
| DATA-02 | Approved logical data model (this document) |
| DATA-03 | Select taxonomy authority and version |
| DATA-04 | Extract main/additional lists; compare prototype JSON |
| DATA-05 | Reconcile taxonomy, synonyms, Khmer names and occurrence; record conflicts |
| DATA-06 | Finalize ID policy and assign permanent IDs with legacy mapping |
| DATA-07 | Create exact JSON Schemas, consolidated master JSON and validation tooling |
| DATA-08 | Establish identification and topography vocabulary |
| DATA-09 | Research original English descriptions with provenance |
| DATA-10 | Populate and review coherent identification profiles |
| DATA-11 | Review Khmer translations and aliases |
| DATA-12 | Generate model mappings and compatible embeddings |
| DATA-13 | Validate and publish versioned dataset |

Catalogue UI and AI prototypes may use small validated fixtures before the full enrichment is complete. Do not present fixtures as production records.

## 14. Open decisions and limitations

Integrated checklist verification, source licensing, remaining Khmer name decisions, remaining concept decisions, detailed JSON Schemas, unknown/absence semantics, profile inheritance, physical database schema, model mapping and scoring remain unfinished. The logical design and multi-characteristic profile structure are agreed; the sample records and proposed normalization/manifest rules require implementation validation. No consolidated production dataset, permanent production IDs or database migration has been generated by this document.
