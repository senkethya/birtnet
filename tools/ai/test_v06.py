import unittest

import numpy as np

from v06_encode import DATA, prepare, read
from v06_evaluate import combine


class MorphologyTests(unittest.TestCase):
    def test_balanced_and_distinct(self):
        records = read(DATA)["species"]
        self.assertEqual(len(records), 28)
        source = {k: ["fixture"] * 12 for k in ("general", "male", "female", "juvenile")}
        for facts in records.values():
            row = prepare(facts, source)
            selected = [a for a in row["atoms"] if a["scored"]]
            self.assertEqual(len(selected), 4)
            self.assertTrue(all(a["appearance"] == "general" for a in selected))
            prompts = row["prompts"]
            self.assertEqual(prompts["A"][0].split(" AND "), prompts["C"])
            self.assertEqual(prompts["B"][0].split(", "), prompts["C"])
            self.assertCountEqual(", ".join(prompts["D"]).split(", "), prompts["C"])
            self.assertEqual(len(row["regions"]), 3)
            with self.assertRaises(ValueError):
                prepare(facts[1:], source)

    def test_aggregation(self):
        a = np.eye(2)
        np.testing.assert_allclose(combine(a, False), [.5, .5])
        np.testing.assert_allclose(combine(a, True), np.ones(2) / np.sqrt(2))
        with self.assertRaises(ValueError):
            combine([a[0], -a[0]], True)
