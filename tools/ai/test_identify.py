import hashlib
import json
import tempfile
import unittest
from pathlib import Path

import torch
from PIL import Image

import identify


class IdentificationTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.rows = identify.read_candidates(Path(__file__).with_name("demo.json"))

    def test_invalid_candidates(self):
        path = self.root / "input.json"
        first, second = self.rows[:2]
        for value in ([], {}, [None], [{"id": "bad", "name": "test"}],
                      [{**first, "name": " "}], [first, first],
                      [first, {**second, "name": first["name"].upper()}]):
            with self.subTest(value=value):
                path.write_text(json.dumps(value), encoding="utf8")
                with self.assertRaises(ValueError):
                    identify.read_candidates(path)

    def test_image_orientation_and_rgb(self):
        path = self.root / "portrait.jpg"
        image = Image.new("L", (8, 4))
        exif = Image.Exif()
        exif[274] = 6
        image.save(path, exif=exif)
        with identify.load_image(path) as result:
            self.assertEqual(result.size, (4, 8))
            self.assertEqual(result.mode, "RGB")

    def test_reject_corrupt_image(self):
        path = self.root / "invalid.jpg"
        path.write_bytes(b"invalid")
        with self.assertRaises(OSError):
            identify.load_image(path)

    def test_missing_or_corrupt_model(self):
        with self.assertRaisesRegex(ValueError, "Missing"):
            identify.verify_model(self.root)
        (self.root / "open_clip_config.json").write_bytes(b"{}")
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            identify.verify_model(self.root)

    def test_imageomics_prompt_reference(self):
        # Digest of the 81 upstream prompts expanded with the label "bird".
        rendered = "\n".join(identify.prompts("bird")).encode()
        self.assertEqual(hashlib.sha256(rendered).hexdigest(),
                         "ccb94d516daf50850b1fb2d8316c0876bc1d9c1b3b5e358baea3fc52c0d30f35")

    def test_normalization(self):
        vectors = torch.tensor([[3., 0.], [0., 4.]])
        result = identify.unit(identify.unit(vectors).mean(dim=0))
        torch.testing.assert_close(result, torch.tensor([2 ** -0.5, 2 ** -0.5]))
        for value in (0., float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                identify.unit(torch.tensor([value]))

    def test_raw_scores_preserve_identity(self):
        results = identify.rank(self.rows[:2], [-0.2, 0.3], 10)
        self.assertEqual(results[0]["id"], self.rows[1]["id"])
        self.assertEqual(results[0]["logit"], 3.)
        self.assertEqual(results[1]["cosine"], -0.2)
        with self.assertRaises(ValueError):
            identify.rank(self.rows[:1], [float("nan")], 10)


if __name__ == "__main__":
    unittest.main()
