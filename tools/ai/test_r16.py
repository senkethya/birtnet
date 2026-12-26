"""Run after r16.py with the frozen private research assets present."""
import csv
import unittest
import numpy as np
import r16


class Diagnostics(unittest.TestCase):
    def test_replay_and_lock(self):
        cases, _, manifest, checks = r16.replay()
        self.assertEqual(checks["hits"], {1: 254, 3: 288, 5: 293, 10: 295})
        species, pairs, old, birds, texts = r16.validate(cases, manifest)
        self.assertEqual((len(species), len(pairs), len(texts)), (42, 25, 64))
        results = r16.read(r16.OUT / "cases.json")
        self.assertEqual(len(results), 322)
        for frozen, result in zip(cases, results, strict=True):
            self.assertEqual(frozen["sha256"], result["sha256"])
            rows = result["scores"]
            self.assertEqual([[uid, row["official"]] for uid, row in rows.items()], frozen["top10"])
            self.assertEqual(result["supported"], len(rows.keys() & species.keys()))
            for uid, row in rows.items():
                self.assertEqual(row["count"], len(species.get(uid, {}).get("variants", [])))
                self.assertEqual(row["v08"] is not None, uid in old["rows"])
                self.assertEqual(row["prompt"], old["rows"].get(uid, {}).get("prompt"))

    def test_wrong_name_and_repeated_id(self):
        item = dict(speciesId="1", englishName="bird", scientificName="X y")
        with self.assertRaises(ValueError):
            r16.identities([item], {"1": dict(english="bird", scientific="Z y")})
        with self.assertRaises(ValueError):
            r16.identities([item, item], {})

    def test_metadata_independence_missing_and_ties(self):
        top = [(str(i), 1-i/10) for i in range(10)]
        species = {u: dict(variants=[dict(scope="adult", text="literal")]) for u in ("0", "2", "11")}
        def score(case):
            return r16.shortlist(case["image"], case["top"], species, {"rows": {}},
                                 {"literal": np.array([0., 1.])})
        case = dict(image=np.array([1., 0.]), top=top, uuid="0")
        rows = score(case)
        for uid in ("11", "1", ""):
            self.assertEqual(rows, score(dict(case, uuid=uid)))
        self.assertNotIn("11", rows)
        self.assertIsNone(rows["1"]["maximum"])
        self.assertNotIn("meanRank", rows["1"])
        self.assertEqual(rows["2"]["maximum"], 0)
        self.assertEqual(rows["2"]["meanRank"], 1)
        pair = r16.compare(rows["0"], rows["2"])
        self.assertEqual(pair["sameScope"], {"adult": 0})
        self.assertIsNone(pair["delta"]["v08"])
        self.assertIsNone(pair["agrees"]["mean"])

    def test_pair_denominators_and_cache(self):
        meta = r16.read(r16.OUT / "verification.json")["text"]
        self.assertEqual(r16.digest(r16.OUT / meta["file"]), meta["sha256"])
        self.assertLessEqual(max(meta["tokens"].values()), 77)
        with (r16.OUT / "pairs.csv").open(encoding="utf-8-sig", newline="") as f:
            pairs = list(csv.DictReader(f))
        misses = [r for r in pairs if r["role"] == "miss" and r["partition"] == "incorrect"]
        self.assertEqual(len({r["sha256"] for r in misses if r["both"] == "True"}), 41)
        self.assertTrue(all(not r["agrees"] for r in pairs if r["role"] == "both-negative"))
        stats = r16.read(r16.OUT / "summary.json")
        self.assertEqual(stats["misses"]["v08"]["n"], 30)
        self.assertEqual(stats["correct"]["photos"], 97)
