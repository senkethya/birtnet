import unittest

from a01 import ASSETS, read
from a03_split import SOURCE
from a06_encode import REVIEW, validate, combine_checked
from a06_precision import summarize
import a02


class PrecisionTests(unittest.TestCase):
    def test_identity_and_structure(self):
        original, updates = read(SOURCE / "review-1.json"), read(REVIEW)
        birds = read(ASSETS / "birds.json")["species"]
        validate(original, updates, birds)
        for bad in (updates[1], dict(updates[0], general="invalid"),
                    dict(updates[0], scientificName="wrong"), dict(updates[0], sources=[])):
            with self.assertRaises(ValueError):
                validate(original, [bad, *updates[1:]], birds)

    def test_exact_text_and_token_budget(self):
        tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
        for row in read(REVIEW):
            packed, audit = combine_checked(row, tokenizer)
            for group in a02.GROUPS:
                self.assertEqual(" ".join(row[group]), " ".join(packed[group]))
                self.assertTrue(all(item["tokens"] <= 77 for item in audit[group]))
        with self.assertRaises(ValueError):
            combine_checked(dict(row, general=["blue " * 100]), tokenizer)

    def test_missing_label_and_elimination(self):
        def result(rank):
            return dict(correct=None, strongest=.5, margin=None,
                        results={"C": dict(rank=None), "C03": dict(rank=rank)})
        stats = summarize([dict(index=28, original=result(1), refined=result(None))])["refined"]
        self.assertNotIn("C", stats)
        self.assertEqual(stats["C03"]["loss"], [28])
        self.assertEqual(stats["C03"]["mrr"], 0)
