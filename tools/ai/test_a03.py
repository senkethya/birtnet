"""Synthetic checks. No private inputs needed."""
import unittest

import numpy as np
from a03 import CONFIGS, enhance, partition, similarities


class OneShotTests(unittest.TestCase):
    def test_cosine(self):
        a, b = np.eye(2, 768)
        self.assertEqual(similarities(a, dict(same=a, opposite=-a, perpendicular=b,
                                              mixed=.6*a + .8*b)),
                         dict(same=1, opposite=-1, perpendicular=0, mixed=.6))

    def test_image_only_weights_and_fixed_slots(self):
        tax = dict(a=.9, b=.85, c=.8)
        refs = dict(a=.2, c=.8, outside=1)
        for i, w in enumerate((.1, .25, .5, .75, 1), 1):
            self.assertEqual(CONFIGS[f"E0{i}"], ("reference", w))
            result = enhance(list(tax), tax, refs, w)
            self.assertAlmostEqual(result["combined"]["a"], .9 - .7*w)
            self.assertEqual(result["combined"]["b"], .85)
            self.assertEqual(result["final"], list("abc" if i == 1 else "cba"))

    def test_reject_leakage_and_multiple_references(self):
        ref = dict(id="a", sha256="1", role="reference")
        query = dict(ref, role="evaluation", sha256="2")
        rows = [ref, query]
        self.assertEqual(partition(rows, ["a"]), ({"a": ref}, [query]))
        with self.assertRaises(ValueError):
            partition([ref, dict(query, sha256="1")], ["a"])
        with self.assertRaises(ValueError):
            partition(rows + [dict(ref, sha256="3")], ["a"])
        with self.assertRaises(ValueError):
            partition(rows, ["a", "b"])
