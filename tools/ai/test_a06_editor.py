import json
import unittest
from tempfile import TemporaryDirectory
from pathlib import Path

from a06_editor import DRAFT, bind, changes, prepare, read, write_new


class EditorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.seed, cls.birds, cls.eligible = prepare()

    def test_binding(self):
        rows = self.seed["entries"]
        self.assertEqual(len(rows), 30)
        self.assertEqual([r["status"] for r in rows], ["approved"] * 6 + ["draft"] * 24)
        self.assertEqual(self.seed["issues"], [])
        self.assertEqual([r["englishName"] for r in rows if r["id"] not in self.eligible],
                         ["Crested Kingfisher", "Rusty-naped Pitta"])
        self.assertEqual(rows[6]["id"], "b3f45ec6-a2a6-4841-ac56-c1c74ac3fcb1")
        self.assertEqual([r["scientificName"] for r in rows[6:]],
                         [r["scientificName"] for r in read(DRAFT)["newSpecies"]])
        self.assertEqual(changes(self.seed, self.seed, self.birds, self.eligible), [])

    def test_unmatched_or_ambiguous(self):
        row = read(DRAFT)["newSpecies"][0]
        bird = self.birds[self.seed["entries"][6]["id"]]
        for birds in ({}, {"one": bird, "two": bird}):
            entries, issues = bind([row], birds)
            self.assertFalse(entries)
            self.assertEqual(len(issues), 1)

    def test_only_approved_eligible_edits(self):
        rows = self.seed["entries"]
        synthetic = dict(rows[6], general=["Synthetic verification only."], sources=["Test fixture"],
                         male=[], female=[], juvenile=[], status="approved")
        excluded = dict(synthetic, **{k: rows[13][k] for k in ("id", "englishName", "scientificName")})
        edited = [synthetic if i == 6 else excluded if i == 13 else row for i, row in enumerate(rows)]
        export = dict(self.seed, entries=edited)
        self.assertEqual(changes(export, self.seed, self.birds, self.eligible), [synthetic])
        for invalid in (dict(export, base={}), dict(export, entries=edited + [synthetic]),
                        dict(export, entries=edited + [dict(synthetic, id="unknown")])):
            with self.assertRaises(ValueError):
                changes(invalid, self.seed, self.birds, self.eligible)

    def test_preserve_versions(self):
        with TemporaryDirectory() as folder:
            path = Path(folder) / "version.json"
            write_new(path, json.dumps(self.seed["base"]))
            with self.assertRaises(FileExistsError):
                write_new(path, "changed")
