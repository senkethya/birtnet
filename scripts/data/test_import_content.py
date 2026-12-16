"""Synthetic enrichment only. Never write the repository's knowledge or media."""
from copy import deepcopy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from uuid import uuid4

from import_content import KEYS, KNOWLEDGE, load_master, merge, read, run, version


class ContentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.master = load_master()
        cls.empty = read(KNOWLEDGE)
        cls.empty.update({k: [] for k in KEYS})
        cls.empty.pop("contentVersion")
        cls.empty["contentVersion"] = version(cls.empty)

    def setUp(self):
        bird = self.master["species"][0]
        self.patch = deepcopy(self.empty)
        self.patch["sources"] = [dict(id="fixture", title="Synthetic", authority="Test",
                                      version="1", accessedAt="2026-02-01", notes="Tests only", pages="p. 1")]
        self.description = dict(speciesId=bird["id"], languageCode="en", overview="Synthetic sample",
                                sourceIds=["fixture"], reviewStatus="APPROVED")
        self.assessment = dict(speciesId=bird["id"], scientificName=bird["scientificName"],
                               avibaseId=bird["externalReferences"]["avibaseId"], authority="IUCN",
                               category="LC", assessmentDate="2025-10-01", sourceId="fixture",
                               reviewStatus="VERIFIED")
        self.patch["descriptions"] = [self.description]
        self.patch["conservation"] = [self.assessment]

    def test_incremental_dry_run_atomic_apply_and_replay(self):
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "knowledge.json"
            path.write_text(json.dumps(self.empty))
            before = path.read_bytes()
            preview, _ = run(path, self.master, self.patch)
            self.assertEqual(path.read_bytes(), before)
            first, _ = run(path, self.master, self.patch, True)
            self.assertEqual(first, preview)
            self.assertEqual(run(path, self.master, self.patch, True)[0], first)
            update = dict(self.empty, contentVersion=first["contentVersion"], descriptions=[
                dict(self.description, languageCode="km", overview="សាកល្បង"),
                dict(self.description, overview="Revised sample")])
            second, changes = run(path, self.master, update, True)
            self.assertEqual(changes["descriptions"], (1, 1, 0))
            self.assertEqual(second["conservation"], first["conservation"])
            self.assertEqual(second["descriptions"][1]["overview"], "សាកល្បង")
            self.assertEqual(run(path, self.master)[0], second)
            saved = path.read_bytes()
            with self.assertRaisesRegex(ValueError, "Stale"):
                run(path, self.master, self.patch, True)
            self.assertEqual(saved, path.read_bytes())
            update.update(contentVersion=second["contentVersion"], conservation=[dict(self.assessment,
                          category="INVALID")])
            with self.assertRaises(ValueError):
                run(path, self.master, update, True)
            self.assertEqual(saved, path.read_bytes())

    def test_conservation_history_and_independent_review(self):
        first, _ = merge(self.master, self.empty, self.patch)
        update = dict(self.empty, contentVersion=first["contentVersion"], conservation=[
            dict(self.assessment, assessmentDate="2026-01-01", reviewStatus="PENDING_REVIEW")])
        second, _ = merge(self.master, first, update)
        self.assertEqual(second["descriptions"], first["descriptions"])
        self.assertEqual(len(second["conservation"]), 2)
        self.assertEqual(second["conservation"][0], self.assessment)
        with self.assertRaisesRegex(ValueError, "new ID"):
            merge(self.master, first, dict(update, sources=[dict(self.patch["sources"][0], version="2")]))

    def test_bad_records(self):
        retired = next(r["id"] for r in self.master["taxonomyHistory"] if r["relationship"] == "SPLIT")
        for collection, errors in {
            "descriptions": [dict(speciesId=retired), dict(languageCode="fr"), dict(sourceIds=[]),
                             dict(sourceIds=["missing"]), dict(overview="A\ufffd"), dict(overview="e\u0301"),
                             dict(overview="ABC\udfff"), dict(overview="ABC\u202e"), dict(overview="ABC\x00"),
                             dict(languageCode="km"), dict(overview="ក្", languageCode="km"),
                             dict(reviewStatus="MAYBE"), dict(overview="  ")],
            "conservation": [dict(category="XX"), dict(authority="Unknown"), dict(assessmentDate="2025-02-29"),
                             dict(assessmentDate="2027-01-01"), dict(sourceId="unknown"),
                             dict(scientificName="Another taxon"), dict(avibaseId="avibase-00000000")],
            "sources": [dict(accessedAt="invalid"), dict(notes=""), dict(pages="")],
        }.items():
            for error in errors:
                with self.subTest(error=error), self.assertRaises(ValueError):
                    patch = deepcopy(self.patch)
                    patch[collection][0].update(error)
                    merge(self.master, self.empty, patch)

    def test_reject_duplicates_incompatible_release_and_changes_outside_knowledge(self):
        for key in ("descriptions", "sources", "conservation"):
            with self.subTest(key=key), self.assertRaises(ValueError):
                merge(self.master, self.empty, dict(self.patch, **{key: self.patch[key] * 2}))
        for field in ("schemaVersion", "datasetVersion", "taxonomyVersion", "masterSha256", "media", "species"):
            with self.subTest(field=field), self.assertRaises(ValueError):
                merge(self.master, self.empty, dict(self.patch, **{field: "wrong"}))
        with self.assertRaisesRegex(ValueError, "checksum"):
            merge(self.master, self.patch)
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "duplicate.json"
            path.write_text('{"id": "one", "id": "two"}')
            with self.assertRaisesRegex(ValueError, "Duplicate JSON"):
                read(path)
            path.write_text("null")
            with self.assertRaisesRegex(ValueError, "JSON object"):
                read(path)

    def test_profiles_keep_multiple_traits_and_explicit_markings(self):
        self.patch["referenceTerms"] = [
            dict(id=term, name=term, category=category, sourceIds=["fixture"])
            for category, term in [("bodyPart", "throat"), ("bodyPart", "crown"), ("color", "white"),
                                   ("color", "black"), ("pattern", "streaked")]]
        trait = dict(bodyPartId="throat", baseColorIds=["white"], colorIds=["black", "white"],
                     patternIds=["streaked"], markings=[dict(patternId="streaked", colorIds=["black"])],
                     isKeyFeature=True, notes=None)
        profile = dict(id=str(uuid4()), speciesId=self.description["speciesId"], sex="UNSPECIFIED",
                       age="ADULT", season="UNSPECIFIED", morph="UNSPECIFIED", subspeciesId=None,
                       characteristics=[trait, dict(trait, bodyPartId="crown")],
                       sourceIds=["fixture"], reviewStatus="DRAFT")
        self.patch["identificationProfiles"] = [profile]
        first, _ = merge(self.master, self.empty, self.patch)
        self.assertEqual(first["identificationProfiles"], [profile])
        for bad in [dict(colorIds=["white"]), dict(baseColorIds=["unknown"]), dict(patternIds=[]),
                    dict(bodyPartId="missing"), dict(isKeyFeature=1)]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                patch = deepcopy(self.patch)
                patch["identificationProfiles"][0]["characteristics"][0].update(bad)
                merge(self.master, self.empty, patch)
        for error in [dict(id=self.description["speciesId"]), dict(subspeciesId=str(uuid4()))]:
            with self.subTest(error=error), self.assertRaises(ValueError):
                merge(self.master, self.empty, dict(self.patch, identificationProfiles=[dict(profile, **error)]))
        with self.assertRaisesRegex(ValueError, "reassign"):
            updated = dict(profile, speciesId=self.master["species"][1]["id"])
            merge(self.master, first, dict(self.empty, contentVersion=first["contentVersion"],
                                          identificationProfiles=[updated]))
