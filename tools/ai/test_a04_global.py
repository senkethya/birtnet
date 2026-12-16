"""Small exact cases for AI-A04.2."""
import unittest

from a04_global import WEIGHTS, measure, rank, score


class GlobalTests(unittest.TestCase):
    def test_missing_zero_negative(self):
        w = WEIGHTS["W01"]
        means = (None, None)
        self.assertEqual(score(.6, None, None, "P02", w, means), .6)
        self.assertAlmostEqual(score(.6, 0, None, "P02", w, means), .4)
        self.assertEqual(score(.6, None, None, "P03", w, means), 30)
        self.assertEqual(score(.6, -.2, None, "P03", w, means), 25)

    def test_relative_centers_per_source(self):
        head = ["u", "a", "b"]
        final, scores = rank(head, dict(u=.6, a=.5, b=.4), dict(a=0, b=1),
                             dict(a=.9), "P04", (1, .5, .5))
        self.assertEqual(scores, dict(u=.6, a=.25, b=.65))
        self.assertEqual(final, ["b", "u", "a"])
        stats = measure(head, final, {"a", "b"}, "outside", 14)
        self.assertEqual(stats["after"], 14)
        self.assertEqual(stats["promoted"], ["b"])
        self.assertEqual(stats["displaced"], ["u"])
        self.assertTrue(stats["falseWinner"])

    def test_fixed_and_ties(self):
        head = ["u", "x", "a"]
        b = dict(u=.5, x=.4, a=.25)
        for policy in ("P01", "P02", "P03"):
            c = dict(x=0, a=.75)
            order, _ = rank(head, b, c, c, policy, WEIGHTS["W01"])
            self.assertEqual(order, ["a", "u", "x"] if policy == "P03" else ["u", "a", "x"])
