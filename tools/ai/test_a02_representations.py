"""Small synthetic checks for the representation comparison."""
import unittest

import numpy as np

from a02_representations import combine, compare, similarity


class Words:
    context_length = 6

    def encode(self, line):
        return line.split()


class RepresentationTests(unittest.TestCase):
    def test_packing_preserves_order_and_reserves_two_tokens(self):
        sentences = ["A B.", "C D.", "E.", "F G H I."]
        self.assertEqual(combine(sentences, Words()), ["A B. C D.", "E.", "F G H I."])
        self.assertEqual(combine([], Words()), [])
        with self.assertRaises(ValueError):
            combine(["A B C D E."], Words())

    def test_maximum_is_one_score_and_can_differ_from_pooled(self):
        image = np.array([1., 0.])
        self.assertEqual(similarity(image, np.eye(2)), 1)
        self.assertAlmostEqual(similarity(image, np.ones((1, 2)) / np.sqrt(2)), 2 ** -.5)

    def test_diagnostic_target_outside_shortlist_cannot_enter(self):
        ids = list("abcdefghijk")
        row = dict(expected_id="k", correct_rank=11, sha256="fixture", split="test",
                   top_five=[{"id": key} for key in ids[:5]])
        image = np.array([1., 0.])
        vectors = {"V04": {"a": np.array([-image]), "c": np.eye(2), "k": np.eye(2)}}
        rows = compare(ids, [row], [image], [np.linspace(.7, .6, 11)], vectors)
        self.assertEqual(len(rows), 3)
        for result in rows:
            self.assertEqual(result["targetCosine"], 1)
            self.assertEqual(result["after"], 11)
            self.assertEqual(result["final"], list("cbadefghij"))
            self.assertNotIn("k", result["traits"])
