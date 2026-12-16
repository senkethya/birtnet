# BETA-03D.1 — Catalogue content enrichment

[BN-DOC-004](../BN-DOC-004-Database-and-Data-Design-v1.0.md) defines the records.
[knowledge.json](../../data/master/knowledge.json) is the knowledge component of that JSON master.
It starts empty. Edit through [import_content.py](../../scripts/data/import_content.py).
Keep taxonomy, names and occurrence in birds.json. Do not also populate its empty descriptions array.
The importer refuses competing definitions. Existing catalogue sources can be referenced by ID.

## Import from PowerShell

Use PowerShell 7 at the repository root with the existing Python environment. The importer uses the standard library.
Keep working copies in the ignored private directory. Use a fresh filename for each batch.

```powershell
$py = '.\tools\ai\.venv\Scripts\python.exe'
$tool = 'scripts/data/import_content.py'
& $py -B scripts/data/validate_catalogue.py
& $py -B $tool
New-Item -ItemType Directory -Force private | Out-Null
$patch = 'private/content-01.json'
& $py -B $tool --template | Out-File -Encoding utf8NoBOM -NoClobber $patch
```

Fill the arrays in the template with complete records for the keys being changed.
Copy the active species UUID from data/master/birds.json. Check the source taxon limits, especially after
splits and merges. Hold ambiguous mappings outside the import. Never substitute a parent or match by common name.
Confirm permission to store and redistribute the text and source data. Review Khmer wording independently.
Only store material suitable for repository access, including drafts and source notes.

```powershell
& $py -B $tool $patch
```

Inspect the proposed counts and content version. Resolve errors and review all status changes before applying.
Use one writer at a time.

```powershell
& $py -B $tool $patch --apply
& $py -B $tool
git diff -- data/master/knowledge.json
& $py -B -m unittest discover -s scripts/data -v
& $py -B scripts/data/process_photos.py --validate  # when a local media package exists
npm test
npm run build
```

Restart Vite after an import. Check `/#directory/<species-uuid>` in English and Khmer.
Inspect dist/directory/birds.json for the published overview and category. Review all files before committing.
The importer never edits the media manifest, photo credits, taxonomy, eligibility, prompts, vectors or AI binaries.

## Format and update rules

The template carries schemaVersion, datasetVersion, taxonomyVersion and masterSha256 from
[the release](../../data/master/manifest.json), plus the current contentVersion.
Leave these fields intact. Use UTF-8 without BOM, NFC text and one paragraph per overview.
The importer rejects duplicate JSON keys, duplicate record keys within a batch, unresolved references,
invalid dates, unsupported values and corrupt Unicode. Khmer zero-width word breaks are allowed.
Script checks cannot verify factual accuracy, translation quality, source authority or licences.

| Collection | Update key | Behaviour |
| --- | --- | --- |
| sources | id | Immutable citation snapshot. Use a new ID for a revision. |
| descriptions | speciesId, languageCode | One complete short overview per language. |
| conservation | speciesId, authority, assessmentDate | Retain earlier assessments. Correct the same assessment by replacing its complete row. |
| referenceTerms | category, id | Immutable shared term. |
| identificationProfiles | id | Permanent UUIDv4. Preserve the parent species. Replace the whole profile including nested traits. |

Omitted arrays and empty arrays preserve existing records. There is no implicit deletion.
An identical replay is a no-op. A changed batch with a stale contentVersion fails. Regenerate the template
and reconcile the intervening edits. The tool validates the combined records before replacing one file atomically.
The contentVersion is SHA-256 of the UTF-8 JSON object excluding contentVersion, with sorted keys, compact
separators and unescaped Unicode. Rows are sorted by update key. A catalogue release change requires explicit
concept review and rebinding before further imports. Do not bypass a failed digest check.

### Sources, descriptions and conservation

These are format examples only. Replace all placeholders and illustrative dates and category with reviewed evidence.
Add records to the generated template, keeping its header.

```json
{
  "sources": [{
    "id": "example-source-1",
    "title": "<source title>",
    "authority": "<publisher or author>",
    "version": "<edition or assessment identifier>",
    "url": "https://example.invalid/source",
    "accessedAt": "2026-01-02",
    "notes": "<rights, attribution and scope>"
  }],
  "descriptions": [{
    "speciesId": "<active UUID>",
    "languageCode": "en",
    "overview": "<original reviewed English text>",
    "sourceIds": ["example-source-1"],
    "reviewStatus": "DRAFT"
  }],
  "conservation": [{
    "speciesId": "<active UUID>",
    "scientificName": "<exact catalogue binomial>",
    "avibaseId": "<externalReferences.avibaseId>",
    "authority": "IUCN",
    "category": "LC",
    "assessmentDate": "2025-12-01",
    "sourceId": "example-source-1",
    "reviewStatus": "DRAFT"
  }]
}
```

- New source IDs use lowercase letters, digits, dots, underscores and hyphens, starting with a letter or digit.
  Supply an HTTP(S) URL or a pages string locating the original in the named edition. Optional license is a string.
  Use an assessment-specific source with its original taxon, identifier and concept review in the citation or notes.
  Dates use YYYY-MM-DD. Assessment date cannot follow source access.
- English (en) and Khmer (km) are independent. Omit unavailable translations. Each supplied overview or profile
  needs at least one distinct source ID. Use only the short overview here. Longer sections remain outside this task.
- Review states are DRAFT, PENDING_REVIEW, APPROVED, VERIFIED, PUBLISHED and REJECTED.
  Existing details show APPROVED, VERIFIED or PUBLISHED descriptions with a labelled language fallback.
  Replacing a displayed description with a draft withdraws that translation. Keep work in the private patch
  until approved if the previous copy should remain visible.
- Categories follow the existing catalogue validator (EX, EW, CR, EN, VU, NT, LC, DD, NE).
  Only the most recent VERIFIED IUCN assessment appears. Newer drafts do not hide earlier verified assessments.
  Missing data has no badge. Never infer a category from occurrence, scores or missing evidence.

### Structured characteristics

Use the nested profile example in [BN-DOC-004 §7](../BN-DOC-004-Database-and-Data-Design-v1.0.md#7-identification-profiles-and-characteristics-dd-05--dd-06).
Replace illustrative IDs and supply sourceIds. Add shared referenceTerms before or alongside profiles, for example
`{"category":"bodyPart","id":"throat","name":"Throat","sourceIds":["example-source-1"]}`.
Categories are bodyPart, color and pattern. IDs start with a lowercase letter and use lowercase letters, digits or hyphens.
Use reviewed stable terms. No production vocabulary is seeded.

Keep sex, age, season and morph as uppercase codes, using UNSPECIFIED for unknown context.
Omit subspeciesId or use null until a matching child is registered. Each profile needs a nonempty
characteristics array. Each trait needs bodyPartId, colorIds, baseColorIds, patternIds, markings and boolean
isKeyFeature. Optional notes may be null. Each marking has patternId and colorIds. Aggregate lists must cover
all details. With markings, patternIds equals the marking patterns. With both base and markings, colorIds equals
the union of all base and marking colours. Empty lists allow incomplete evidence. Omit unknown traits.
Profile code vocabularies still need editorial standardization. Profiles remain outside the directory and AI ranking.

## Verification boundary

Use synthetic records in temporary copies only. The automated tests exercise incremental edits, history, rejected
imports, multiple traits, localized rendering, fallback, credits and review gates. Production content was left empty.
The [media workflow](BETA-03A-Photo-Processing.md) retains separate approval, attribution and licence checks.
