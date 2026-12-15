import csv
import json
import tempfile
import unittest
from pathlib import Path

from evaluate import MAPPING, save_results, inventory, dataset_hash, flatten, metrics, read_mapping, record


class EvaluationTests(unittest.TestCase):
    def setUp(self):
        self.ranked = [
            {"id": str(i), "english": f"Test {i}", "name": f"Synthetic {i}",
             "cosine": 0.8 - 0.1 * i}
            for i in range(6)
        ]

    def test_boundaries_and_misses(self):
        rows = [record("test/a.jpg", self.ranked[i], self.ranked, 12) for i in (0, 4, 5)]
        self.assertEqual([r["correct_rank"] for r in rows], [1, 5, 6])
        self.assertEqual(metrics(rows)["top1_correct"], 1)
        self.assertEqual(metrics(rows)["top5_correct"], 2)
        self.assertAlmostEqual(metrics(rows)["top1_accuracy"], 1 / 3)
        self.assertAlmostEqual(rows[2]["margin"], 0.1)
        self.assertEqual(flatten(rows[2])["rank5_id"], "4")
        self.assertFalse(rows[2]["top5"])

    def test_unresolved_and_empty(self):
        row = record("test/a.jpg", dict(id="", english="", name=""), self.ranked, 5)
        self.assertIsNone(row["correct_rank"])
        self.assertEqual(len(row["top_five"]), 5)
        self.assertEqual(metrics([row])["scored"], 0)
        self.assertIsNone(metrics([])["top5_accuracy"])

    def test_missing_expected_id_fails(self):
        with self.assertRaises(ValueError):
            record("test/a.jpg", {"id": "missing"}, self.ranked, 1)

    def test_fixture(self):
        folders = read_mapping(MAPPING)
        self.assertEqual(len(folders), 31)
        for row in folders.values():
            self.assertEqual(bool(row["id"]), bool(row["name"]))

    def test_artifacts_include_failures_to_rank_first(self):
        folders = {}
        records = []
        for i in (0, 5):
            folder = str(i)
            folders[folder] = dict(folder=folder, **self.ranked[i])
            records.append(record(folder + "/a.jpg", self.ranked[i], self.ranked, 10))
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            save_results(output, {}, folders, records, [])
            report = json.loads((output / "results.json").read_text())
            self.assertEqual(report["overall"]["scored"], 2)
            with (output / "incorrect.csv").open(encoding="utf-8-sig") as stream:
                errors = list(csv.DictReader(stream))
            self.assertEqual(len(errors), 1)
            self.assertEqual(errors[0]["correct_rank"], "6")
            self.assertEqual(errors[0]["photo"], "5/a.jpg")

    def test_dataset_changes_and_sidecars(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "bird").mkdir()
            photo = root / "bird/a.jpg"
            photo.write_bytes(b"original")
            (root / "bird/b.dat").write_bytes(b"sidecar")
            photos = inventory(root, {"bird": {}})
            self.assertEqual(len(photos), 1)
            first = dataset_hash(photos, root)
            photo.write_bytes(b"new")
            self.assertNotEqual(first, dataset_hash(photos, root))
            with self.assertRaises(ValueError):
                inventory(root, {"renamed": {}})
