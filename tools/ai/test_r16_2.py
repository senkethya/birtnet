"""Focused R16.2 checks using frozen local assets and completed Phase A outputs."""
import unittest
from collections import Counter

import numpy as np

import r16_2 as run


class PhaseA(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cases, raw, _, cls.checks = run.replay()
        cls.images = np.stack([run.vector(raw[c["sha256"]]) for c in cls.cases])
        rows = run.read(run.BASE / "baseline.json")["rows"]
        keep = [i for i, row in enumerate(rows) if row["policy"] == "verifiedRecorded"]
        cls.ids = [rows[i]["id"] for i in keep]
        cls.matrix = np.fromfile(run.BASE / "baseline.f32", "<f4").reshape(711, 768)[keep]
        cls.original = run.scores(cls.images, cls.matrix)
        cls.report = run.read(run.OUT / "summary.json")
        cls.meta = run.read(run.OUT / "prompt-provenance.json")

    def test_frozen_checksums_and_hits(self):
        baseline = self.report["baseline"]
        self.assertEqual(self.checks["pins"], baseline["pins"])
        self.assertEqual(run.sha(self.original.tobytes()), baseline["scoreSha256"])
        self.assertEqual(self.original.shape, (322, 625))
        self.assertEqual(self.checks["hits"], {1: 254, 3: 288, 5: 293, 10: 295})

    def test_all_replacements_repeatably_preserve_other_columns(self):
        vectors = np.load(run.OUT / "phase-a.npy", allow_pickle=False)
        arms = [a for a in self.meta["vectors"] if a["arm"] != "N0"]
        self.assertEqual(len(arms), 21)
        frozen = self.matrix.copy()
        for arm, v in zip(arms, vectors, strict=True):
            self.assertEqual(run.sha(v.tobytes()), arm["sha256"])
            col = self.ids.index(arm["target"])
            result = run.substitute(self.images, self.matrix, self.original, col, v)
            repeat = run.substitute(self.images, self.matrix, self.original, col, v)
            self.assertEqual(result.tobytes(), repeat.tobytes())
            self.assertTrue(np.array_equal(self.matrix, frozen))
            other = np.arange(625) != col
            self.assertEqual(result[:, other].tobytes(), self.original[:, other].tobytes())
            if arm["targetName"] == "Collared Owlet" and arm["arm"] == "N1":
                self.assertEqual(result.tobytes(), self.original.tobytes())

    def test_truth_only_changes_evaluation(self):
        scores = np.array([[0.5, 0.5, 0.6], [0.8, 0.8, 0.]])
        for truth in ["A", "B", "C", "absent", ""]:
            rows = list(run.describe(scores, [{"uuid": truth}]*2, ["A", "B", "C"], 1))
            self.assertEqual([r["winner"] for r in rows], ["C", "A"])
            self.assertEqual([r["candidateRank"] for r in rows], [3, 2])
            self.assertEqual([r["candidateCosine"] for r in rows], [0.5, 0.8])
            if truth in ("", "absent"):
                self.assertTrue(all(r["truthRank"] is None for r in rows))

    def test_export_counts_and_partitions(self):
        rows = run.csv_rows(run.OUT / "cases.csv")
        self.assertEqual(len(rows), 31*322)
        self.assertEqual(len({(r["target"], r["arm"], r["sha256"]) for r in rows}), len(rows))
        for arm in self.report["arms"]:
            sub = [r for r in rows if (r["target"], r["arm"]) == (arm["target"], arm["arm"])]
            self.assertEqual(Counter(r["partition"] for r in sub),
                             dict(primary=295, unavailable=5, flagged=21, unresolved=1))
            for k in run.KS:
                self.assertEqual(arm[f"hits{k}"], sum(int(r["truthRank"]) <= k for r in sub
                                                      if r["partition"] == "primary"))
            self.assertEqual(arm["hits1"], 254 + arm["recoveredN0"] - arm["displacedN0"])
            self.assertTrue(all(not r["truthRank"] for r in sub if r["partition"] == "unavailable"))
