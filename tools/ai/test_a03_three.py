"""Independent checks of the three reference representations."""
import unittest

import numpy as np

import a03_five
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

    def test_five_shot_scores(self):
        refs = np.eye(5, 768)
        q = .6 * refs[0] + .8 * refs[4]
        scores = aggregate(q, refs)
        self.assertEqual(scores["individual"], [.6, 0, 0, 0, .8])
        self.assertAlmostEqual(scores["maximum"], .8)
        self.assertAlmostEqual(scores["mean"], 1.4 / 5)
        self.assertAlmostEqual(scores["prototype"], 1.4 / np.sqrt(5))

    @unittest.skipUnless(a03_five.MANIFEST.exists(), "Local five-shot selection unavailable")
    def test_nested_five_shot_selection(self):
        prior, current = frozen(), a03_five.frozen()
        self.assertEqual(current["queries"], prior["queries"])
        hashes = set(current["queries"])
        for key, group in current["references"].items():
            photos = group["photos"]
            self.assertEqual(photos[:3], prior["references"][key]["photos"])
            self.assertEqual([p["role"] for p in photos[3:]], ["reserve", "reserve"])
            for photo in photos:
                self.assertEqual(key, photo["id"])
                self.assertNotIn(photo["sha256"], hashes)
                hashes.add(photo["sha256"])
        self.assertEqual(len(hashes), 79)
