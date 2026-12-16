import unittest

from a04_cascade import cascade, observations, summarize


class CascadeTests(unittest.TestCase):
    case = dict(index=1, order=["a", "b", "u", "d"], target="b", rank=2,
                taxonomy=dict(a=.8, b=.7, u=.6, d=.5),
                characteristic=dict(a=.5, b=.9, d=1),
                reference=dict(a=.9, b=0, d=1))

    def test_independent_unresolved_and_no_reentry(self):
        result = cascade(self.case, "C01", (3, 1, 1))
        self.assertEqual(result["second"]["kept"], ["a", "u"])
        self.assertEqual(result["third"]["kept"], ["a", "u"])
        self.assertNotIn("u", result["third"]["scores"])
        self.assertEqual(result["second"]["scores"]["b"], 0)
        self.assertEqual(cascade(self.case, "C01", (3, 3, 1))["third"]["kept"], ["b", "u"])

    def test_carry_slots_and_break_ties_by_taxonomy(self):
        case = dict(self.case, reference=dict(a=.1, b=.9, d=.4), characteristic=dict(a=.5, b=.5, d=.5))
        result = cascade(case, "C01", (4, 3, 1))
        self.assertEqual(result["second"]["kept"], ["b", "d", "u"])
        self.assertEqual(result["third"]["kept"], ["b", "u"])
        result = cascade(case, "C01", (4, 4, 1))
        self.assertEqual(result["third"]["ranked"], ["a", "b", "u", "d"])

    def test_cumulative(self):
        result = cascade(self.case, "C04", (3, 2, 1))
        self.assertEqual(result["second"]["scores"]["u"], .6)
        self.assertEqual(result["second"]["kept"], ["b", "a"])
        self.assertAlmostEqual(result["third"]["scores"]["b"], 1.6/3)
        self.assertEqual(result["third"]["kept"], ["a"])
        with self.assertRaises(ValueError):
            cascade(self.case, "C03", (3, 4, 1))

    def test_ties_and_eliminated_mrr(self):
        case = dict(self.case, reference=dict(a=.5, b=.5))
        self.assertEqual(cascade(case, "C01", (3, 1, 1))["second"]["kept"], ["a", "u"])
        rows = [dict(results=dict(test=observations(case, stages, ["b"]))) for stages in
                [(["a"], ["a"], ["a"]), (["a", "b"], ["a"], ["a"]),
                 (["a", "b"], ["a", "b"], ["a"]), (["a", "b"], ["b"], ["b"])]]
        stats = summarize(rows, "test")
        self.assertEqual(stats["survival"], [3, 2, 1])
        self.assertEqual(stats["hits"], [1, None, None, None])
        self.assertEqual(stats["mrr"], .25)
        self.assertEqual(len(stats["winWithoutCut"]), 1)
