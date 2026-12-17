import unittest

import torch

from prompt_lab import a02, independent
from v05_controlled import vector


class PromptTests(unittest.TestCase):
    def test_independent_vectors_and_context_limit(self):
        tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
        full, long = "bird " * 75, "bird " * 76

        def encode(lines):
            self.assertEqual(lines, [full, "blue"])
            return torch.eye(2, 768)

        rows = independent([full, long, "blue"], tokenizer, encode)["rows"]
        self.assertEqual([r["tokens"] for r in rows], [77, 78, 3])
        self.assertEqual(vector(rows[0]["vector"])[0], 1)
        self.assertIsNone(rows[1]["vector"])
        self.assertEqual(vector(rows[2]["vector"])[1], 1)
        for bad in [[], [" "], [42], ["a"] * 65]:
            with self.assertRaises(ValueError):
                independent(bad, tokenizer, encode)
