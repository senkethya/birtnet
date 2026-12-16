"""Synthetic geometry and review boundaries, independent of private image files."""
import copy
import unittest

import numpy as np
import torch

import a02


class Characteristics(unittest.TestCase):
    def setUp(self):
        self.rows = a02.base.read(a02.TEMPLATE)
        self.birds = copy.deepcopy(self.rows)
        self.entry = self.rows[0]
        self.axis = torch.eye(3)

    def test_blank_and_review_gate(self):
        self.assertEqual(a02.validate(self.rows, self.birds), {})
        self.entry["general"] = ["fixture"]
        self.assertEqual(a02.validate(self.rows, self.birds), {})
        self.entry["status"] = "approved"
        with self.assertRaises(ValueError):
            a02.validate(self.rows, self.birds)
        self.entry["sources"] = ["synthetic test"]
        self.assertEqual(list(a02.validate(self.rows, self.birds)), [self.entry["id"]])

    def test_identity_and_input_validation(self):
        for field, value in [("id", self.rows[1]["id"]), ("scientificName", "wrong"),
                             ("male", [" "]), ("status", "unknown"), ("juvenile", "text")]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                a02.validate([dict(self.entry, **{field: value}), *self.rows[1:]], self.birds)

    def test_equal_group_means_and_name_prefix(self):
        self.entry.update(general=["x", "y"], female=["z"])
        seen = []

        def encode(lines):
            seen.extend(lines)
            return self.axis[:2] if len(lines) == 2 else self.axis[2:]

        labels, vectors = a02.prototypes(self.entry, self.axis[0], encode, True, False, 1)
        self.assertEqual(labels, ["pooled"])
        self.assertEqual(seen[0], f"A photo of {self.entry['scientificName']}. x")
        np.testing.assert_allclose(vectors[0], [.5, .5, 2**-.5], atol=1e-6)

    def test_weights(self):
        self.entry.update(male=["x"])
        def mix(weight):
            return a02.prototypes(self.entry, self.axis[0], lambda _: self.axis[1:2],
                                  False, False, weight)[1][0]
        np.testing.assert_array_equal(mix(0), [1, 0, 0])
        np.testing.assert_array_equal(mix(1), [0, 1, 0])
        np.testing.assert_allclose(mix(.5), [2**-.5, 2**-.5, 0], atol=1e-6)
        with self.assertRaises(ValueError):
            mix(1.1)
        with self.assertRaises(ValueError):
            a02.identify.unit(torch.zeros(3))

    def test_multiple_prototypes_still_rank_623_species(self):
        self.entry.update(male=["x"], juvenile=["y"])
        def encode(lines):
            return self.axis[:1] if lines == ["x"] else self.axis[1:2]
        labels, vectors = a02.prototypes(self.entry, self.axis[2], encode, False, True, 1)
        self.assertEqual(labels, ["male", "juvenile"])
        matrix = np.tile(self.axis[2].numpy(), (623, 1))
        original = matrix.copy()
        scores = a02.score(self.axis.numpy(), matrix, {42: vectors})
        self.assertEqual(scores.shape, (3, 623))
        np.testing.assert_array_equal(scores[:, 42], [1, 1, 0])
        np.testing.assert_array_equal(np.delete(scores, 42, axis=1), np.delete(matrix.T, 42, axis=1))
        np.testing.assert_array_equal(matrix, original)
