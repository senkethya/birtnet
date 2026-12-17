import unittest

import numpy as np

from v05_controlled import compare, replay, ROOT


class ControlledTests(unittest.TestCase):
    def setUp(self):
        self.images = np.eye(2)
        self.vectors = dict(x=self.images[0], y=self.images[1], negative=-self.images[0])
        self.rows = {"one": [dict(appearance="general", feature="c", text="x"),
                             dict(appearance="juvenile", feature="p", text="y")],
                     "two": [dict(appearance="general", feature="c", text="negative")]}

    def run_mode(self, mode):
        return compare(self.rows, "feature", mode, self.vectors, self.images)

    def test_appearance_and_pooling(self):
        info, values = self.run_mode("A")
        self.assertEqual(list(info["branches"]["one"]), ["general"])
        self.assertEqual(values["mean"]["two"][0], (-1, "general"))
        self.assertEqual(self.run_mode("original")[1]["mean"]["one"][1], (1, "juvenile"))
        _, values = self.run_mode("C")
        self.assertEqual(values["mean"]["one"][1], (.5, "juvenile"))
        self.assertAlmostEqual(values["pool"]["one"][1][0], 1 / np.sqrt(2))

    def test_shared_groups_need_a_complete_branch_for_every_species(self):
        info, values = self.run_mode("B")
        self.assertEqual(info["shared"], ["c"])
        self.assertEqual(values["mean"]["one"][1], (0, "general"))
        self.rows["two"].append(dict(appearance="general", feature="p", text="y"))
        info, values = self.run_mode("B")
        self.assertEqual(info["missing"], ["one"])
        self.assertFalse(values)
        self.rows["two"] = [dict(appearance="general", feature="s", text="x")]
        self.assertEqual(self.run_mode("B")[1], {})

    @unittest.skipUnless((ROOT / "v05/run-2").is_dir(), "Private V05 replay required")
    def test_frozen_replay(self):
        data = replay()
        self.assertEqual(data["report"]["V02"]["hits"], [36, 49, 49])
        self.assertEqual(data["report"]["feature-original-mean"]["winners"], {"juvenile": 49})
        for results in data["results"].values():
            self.assertEqual(len(results), 49)
            for row in results:
                self.assertEqual(len(set(row["order"])), 28)
                self.assertEqual(row["rank"] == 1, row["margin"] > 0)
