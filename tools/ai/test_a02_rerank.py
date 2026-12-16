"""Synthetic fixed-slot checks for AI-A02.4."""
import unittest

from a02_rerank import WEIGHTS, rerank, summarize


class ShortlistTests(unittest.TestCase):
    def setUp(self):
        self.order = list("ABCDE")
        self.taxonomy = dict(zip("ABCDEF", [.9, .8, .7, .6, .5, .4]))

    def test_covered_can_swap_without_moving_fixed_slots_or_promoting_outsiders(self):
        traits = {"A": .1, "D": .9, "F": 1}
        self.assertEqual(rerank(self.order, self.taxonomy, traits, 1), list("DBCAE"))
        self.assertEqual(rerank(self.order, self.taxonomy, traits, .1), self.order)
        self.assertEqual(rerank(self.order, self.taxonomy, traits, .5), list("DBCAE"))
        self.assertEqual(self.order, list("ABCDE"))

    def test_missing_coverage_singletons_and_ties_preserve_retrieval_order(self):
        for traits in ({}, {"B": 1}, {"A": .4, "D": .4}):
            for weight in WEIGHTS:
                self.assertEqual(rerank(self.order, self.taxonomy, traits, weight), self.order)

    def test_absence_and_coverage_block_are_distinct(self):
        rows = [dict(k=5, initial=self.order, final=self.order, rank=i, after=i,
                     traits={"B": .6, "C": .7}, expected=key)
                for key, i in [("A", 1), ("B", 2), ("F", 6)]]
        stats = summarize(rows, {key: key for key in self.taxonomy})
        self.assertEqual((stats["retrieved"], stats["absent"], stats["blocked"]), (2, 1, 1))
        self.assertEqual(stats["no_pair"], 0)
