"""Run after staging R15.2. Only the integration tests need private local inputs."""
import csv
import unittest

import numpy as np

import r15_2 as stage
from r12 import read, verify


class SafetyTests(unittest.TestCase):
    def test_index_collision(self):
        with self.assertRaisesRegex(ValueError, "Duplicate index"):
            stage.check_unique([dict(id=name, scientificName=name, index=7) for name in ("A", "B")])

    def test_row_identity_and_vector(self):
        lineage = ["Animalia", "Chordata", "Aves", "Order", "Family", "Example", "bird"]
        labels = [(lineage, "Example")]
        row = dict(index=0, lineage=" > ".join(lineage), name="Example bird", common="Example")
        matrix = np.ones((1, 1))
        stage.check_row(labels, matrix, row)
        for change in [dict(index=-1), dict(index=1), dict(lineage="wrong"), dict(common="Other"),
                       dict(name="Example other")]:
            with self.assertRaises(ValueError):
                stage.check_row(labels, matrix, {**row, **change})
        for invalid in [0, np.nan, np.inf]:
            with self.assertRaises(ValueError):
                stage.check_row(labels, matrix * invalid, row)


@unittest.skipUnless((stage.OUT / "manifest.json").exists(), "Requires local staged release")
class ReleaseTests(unittest.TestCase):
    def test_manifest_and_official_columns(self):
        manifest = read(stage.OUT / "manifest.json")
        for name, digest in manifest["sha256"].items():
            verify(stage.OUT / name, digest)
        package = read(stage.OUT / "official.json")
        self.assertEqual((package["model"], package["tree"]), (stage.r12.MODEL, stage.r12.TREE))
        rows = package["rows"]
        stage.check_unique(rows)
        self.assertEqual(len(rows), 674)
        self.assertEqual(rows, sorted(rows, key=lambda row: row["index"]))
        previous = read(stage.r12.OUT / "official.json")
        self.assertEqual(len(previous["rows"]), 604)
        self.assertEqual(previous["scale"], package["scale"])
        self.assertTrue(all(row in rows for row in previous["rows"]))
        published = np.load(stage.TREE / "txt_emb_species.npy", mmap_mode="r")
        staged = np.fromfile(stage.OUT / "official.f32", dtype="<f4").reshape(674, 768)
        np.testing.assert_array_equal(staged, published[:, [r["index"] for r in rows]].T)

    def test_scope_and_policy(self):
        diff = read(stage.OUT / "diff.json")
        with (stage.OUT / "diff.csv").open(encoding="utf-8-sig", newline="") as stream:
            self.assertEqual([(r["speciesId"], r["decision"]) for r in csv.DictReader(stream)],
                             [(r["speciesId"], r["decision"]) for r in diff])
        self.assertEqual(len(diff), 107)
        self.assertEqual(sum(r["proposedIndex"] is not None for r in diff), 74)
        selected = {r["scientificName"]: r["selectedIndex"] for r in diff if r["decision"] == "selected"}
        self.assertEqual(len(selected), 70)
        self.assertEqual(selected["Anarhynchus atrifrons"], 342128)
        self.assertEqual(selected["Hydrornis phayrei"], 347949)
        self.assertTrue(set(selected).isdisjoint(stage.HOLD))
        self.assertTrue(set(selected.values()).isdisjoint({r["index"] for r in read(stage.OUT / "conflicts.json")}))
        self.assertFalse(next(r for r in diff if r["scientificName"] == "Hydrornis oatesi")["recordedCandidate"])
        eligible = set(read(stage.OUT / "occurrence/cambodia.json")["verifiedRecorded"])
        ids = {r["id"] for r in read(stage.OUT / "official.json")["rows"]}
        self.assertEqual(len(eligible & ids), 601)
        for r in diff:
            self.assertEqual(r["speciesId"] in ids, r["decision"] == "selected")
            self.assertEqual(r["recordedCandidate"], r["speciesId"] in eligible & ids)

    def test_only_confirmations_changed(self):
        old = stage.load_master()
        new = stage.load_master(stage.OUT / "master/birds.json")
        self.assertEqual(old["taxonomyHistory"], new["taxonomyHistory"])
        changed = set()
        for a, b in zip(old["species"], new["species"], strict=True):
            if a != b:
                changed.add(a["externalReferences"]["ebirdCode"])
                self.assertEqual(a["occurrenceStatus"], "POTENTIAL")
                self.assertEqual(b["occurrenceStatus"], "RECORDED")
                self.assertEqual(b, dict(a, occurrenceStatus="RECORDED", occurrenceEvidence=b["occurrenceEvidence"]))
        self.assertEqual(changed, {"mohcuc1", "orblau1", "bncjuf1"})
        bird = next(b for b in new["species"] if b["externalReferences"]["ebirdCode"] == "bncjuf1")
        del bird["occurrenceEvidence"]
        with self.assertRaisesRegex(ValueError, "confirmation"):
            stage.validate(new)
