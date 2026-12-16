"""AI-A04.1 synthetic checks, independent of private photographs."""
import unittest
from a04 import configurations, effective, hybrid


class HybridTests(unittest.TestCase):
    def test_weights(self):
        configs = configurations()
        self.assertEqual(len(configs), 44)
        self.assertEqual(configs["J04"]["weights"], (1/3,) * 3)
        self.assertEqual(effective("H01", .5, .5), (.25, .25, .5))
        self.assertEqual(effective("H02", .5, .5), (.25, .5, .25))
        for config in configs.values():
            self.assertAlmostEqual(sum(config["weights"]), 1)

    def test_fixed_slots_and_controls(self):
        initial = list("ABCD")
        tax = dict(A=.8, B=.7, C=.6, D=.5, E=.4)
        text = dict(A=.1, D=.9, E=1)
        refs = dict(A=.9, D=.1, E=1)
        configs = configurations()
        for key, config in configs.items():
            result = hybrid(initial, tax, text, refs, config)
            self.assertEqual(result["final"][1:3], ["B", "C"])
            self.assertCountEqual(initial, result["final"])
            self.assertEqual(result["combined"]["B"], .7)
            if config["order"] == "H03":
                self.assertIsNone(result["middle"])
                continue
            control = hybrid(initial, tax, text, refs, configs["control-" + key])
            self.assertEqual(control["final"], result["final"])
            for k in initial:
                self.assertAlmostEqual(control["combined"][k], result["combined"][k])
        seq = hybrid(initial, tax, text, refs, configs["H01-50-50"])
        self.assertEqual(seq["middle"]["final"], list("DBCA"))
        self.assertEqual(seq["final"], initial)

    def test_mismatched_coverage(self):
        with self.assertRaises(ValueError):
            hybrid(["A"], {"A": .5}, {}, {"A": .5}, configurations()["J04"])
