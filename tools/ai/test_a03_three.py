"""Independent checks of the three reference representations."""
import unittest

import numpy as np

from a03_three import aggregate, frozen, MANIFEST


class ThreeShotTests(unittest.TestCase):
    def test_distinct_reductions(self):
        a, b, c = np.eye(3, 768)
        q = .6 * a + .8 * b
        refs = np.stack([a, -b, c])
        scores = aggregate(q, refs)
        self.assertEqual(scores["individual"], [.6, -.8, 0])
        self.assertAlmostEqual(scores["maximum"], .6)
        self.assertAlmostEqual(scores["mean"], q @ refs.mean(axis=0))
        self.assertAlmostEqual(scores["prototype"], -.2 / np.sqrt(3))

    def test_zero_centroid(self):
        with self.assertRaises(ValueError):
            aggregate(np.ones(768), np.zeros((3, 768)))

    @unittest.skipUnless(MANIFEST.exists(), "Local split unavailable")
    def test_frozen_separation(self):
        data = frozen()
        hashes = set(data["queries"])
        self.assertEqual(len(hashes), 49)
        for key, group in data["references"].items():
            self.assertEqual([p["role"] for p in group["photos"]], ["reference", "reserve", "reserve"])
            for photo in group["photos"]:
                self.assertEqual(key, photo["id"])
                self.assertNotIn(photo["sha256"], hashes)
                hashes.add(photo["sha256"])
        self.assertEqual(len(hashes), 67)
