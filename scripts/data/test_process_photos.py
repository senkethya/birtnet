"""Synthetic local photos only. No owner files or external services."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from PIL import Image

from process_photos import name_index, normalized, read_json, run
from validate_catalogue import load_master


class MediaTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.source = self.root / "originals"
        self.out = self.root / "output"
        self.config = self.root / "config.json"
        self.folder = self.source / "Common Kingfisher"
        self.folder.mkdir(parents=True)
        self.file = self.folder / "one.jpg"
        self.make(self.file)
        self.configure()

    def configure(self, **settings):
        self.config.write_text(json.dumps(settings), encoding="utf8")

    def make(self, path, color="blue"):
        exif = Image.Exif()
        exif[274] = 6
        exif[315] = "PRIVATE"
        exif[34853] = {1: "N", 2: (1, 2, 3)}
        Image.new("RGB", (2000, 1000), color).save(path, exif=exif)

    def process(self, **kwargs):
        return run(self.source, self.out, self.config, **kwargs)

    def rows(self):
        return read_json(self.out / "manifest.json")["media"]

    def test_orientation_sizes_quality_and_privacy(self):
        original = self.file.read_bytes()
        with Image.open(self.file) as photo:
            self.assertTrue(photo.getexif().get_ifd(34853))
        self.assertEqual(len(self.process()["new"]), 1)
        self.assertEqual(original, self.file.read_bytes())
        row, = self.rows()
        self.assertTrue(row["primary"])
        for name, edge, quality in [("thumbnail", 320, 80), ("preview", 800, 85), ("large", 1600, 92)]:
            v = row["variants"][name]
            self.assertEqual(v["quality"], quality)
            with Image.open(self.out / v["path"]) as image:
                self.assertEqual(image.format, "WEBP")
                self.assertEqual(image.size, (edge // 2, edge))
                self.assertFalse(image.getexif())
        text = (self.out / "manifest.json").read_text()
        for private in ("PRIVATE", "one.jpg", "Kingfisher", str(self.root)):
            self.assertNotIn(private, text)
        self.assertEqual(self.process(validate_only=True), {"validated": 1})

    def test_dry_run_aliases_and_ambiguity(self):
        for folder in ("Grey Heron", "White-crowned Forktail", "Blue Whistling Thrush", "Mystery"):
            (self.source / folder).mkdir()
        Image.new("RGB", (64, 64)).save(self.source / "Grey Heron/a.png")
        result = self.process(dry_run=True)
        self.assertFalse(self.out.exists())
        self.assertEqual(len(result["new"]), 2)
        self.assertEqual(result["unmatched"], ["Mystery"])
        self.assertCountEqual(result["ambiguous"], ["White-crowned Forktail", "Blue Whistling Thrush"])
        names = name_index(load_master())
        self.assertEqual(names[normalized("Grey Heron")], names[normalized("Gray Heron")])
        self.assertEqual(names[normalized("Common Kingfisher")], names[normalized("COMMON_kingfisher")])

    def test_duplicate_primary_credit_small_png_webp(self):
        second = self.folder / "two.png"
        Image.new("RGBA", (50, 20), (1, 2, 3, 100)).save(second)
        (self.folder / "copy.png").write_bytes(second.read_bytes())
        Image.new("RGB", (20, 20)).save(self.folder / "three.webp")
        key = "Common Kingfisher/two.png"
        self.configure(primary=[key], photos={key: {"photographer": "Synthetic"}},
                       defaults={"copyright": "Fixture", "license": "test"})
        self.assertEqual(len(self.process()["duplicates"]), 1)
        self.assertEqual(len(self.rows()), 3)
        primary, = [row for row in self.rows() if row["primary"]]
        self.assertEqual(primary["rights"]["photographer"], "Synthetic")
        self.assertEqual(primary["rights"]["copyright"], "Fixture")
        for v in primary["variants"].values():
            self.assertEqual((v["width"], v["height"]), (50, 20))
        self.assertEqual(len(self.process()["skipped"]), 3)

    def test_incremental_replacement_rename_removal_and_restore(self):
        self.process()
        row, = self.rows()
        paths = [self.out / v["path"] for v in row["variants"].values()]
        with patch("process_photos.render", side_effect=AssertionError("unnecessary encode")):
            self.configure(defaults={"photographer": "Credit"})
            self.assertEqual(len(self.process()["skipped"]), 1)
        self.assertEqual(self.rows()[0]["rights"]["photographer"], "Credit")
        self.make(self.file, "red")
        self.assertEqual(len(self.process()["regenerated"]), 1)
        self.file = self.file.rename(self.folder / "changed.jpg")
        self.assertEqual(len(self.process()["renamed"]), 1)
        self.assertEqual(self.rows()[0]["id"], row["id"])
        hidden = self.file.rename(self.root / "away.jpg")
        self.assertEqual(len(self.process()["removed"]), 1)
        self.assertFalse(self.rows())
        hidden.rename(self.file)
        self.process()
        self.assertEqual(self.rows()[0]["id"], row["id"])
        self.assertTrue(all(p.exists() for p in paths))

    def test_mark_and_recipe_changes(self):
        self.configure(variants={"thumbnail": [120, 71]}, watermark={"mode": "NONE"})
        self.process()
        variant = self.rows()[0]["variants"]["thumbnail"]
        self.assertEqual((variant["height"], variant["quality"]), (120, 71))
        logo = self.root / "logo.png"
        self.configure(watermark={"mode": "APPLY", "png": "logo.png", "opacity": 70})
        for color in ((255, 255, 255, 180), (0, 0, 0, 180)):
            Image.new("RGBA", (80, 40), color).save(logo)
            self.assertEqual(len(self.process()["regenerated"]), 1)
            with Image.open(self.out / self.rows()[0]["variants"]["thumbnail"]["path"]) as image:
                marked = image.getpixel((150, 310))
                if color[0] == 0:
                    self.assertLess(marked[2], 220)
                else:
                    self.assertGreater(marked[0], 40)
        Image.new("RGB", (30, 30)).save(logo)
        with self.assertRaises(ValueError):
            self.process()

    def test_bad_inputs_and_tampered_output(self):
        self.process()
        before = self.rows()
        (self.folder / "bad.jpeg").write_bytes(b"not a jpeg")
        self.assertTrue(self.process()["errors"])
        self.assertEqual(before, self.rows())
        (self.out / before[0]["variants"]["large"]["path"]).write_bytes(b"damaged")
        with self.assertRaises(ValueError):
            self.process(validate_only=True)
        with self.assertRaises(ValueError):
            run(self.source, self.folder / "media")
        self.configure(variants={"large": [2000, 101]})
        with self.assertRaises(ValueError):
            self.process()

    def test_duplicate_across_species_and_folder_override(self):
        other = self.source / "Unrecognized"
        other.mkdir()
        (other / "duplicate.jpeg").write_bytes(self.file.read_bytes())
        heron, = name_index(load_master())[normalized("Gray Heron")]
        self.configure(folders={other.name: heron})
        result = self.process()
        self.assertTrue(result["errors"])
        self.assertFalse(self.out.exists())

    def test_manifest_stability_missing_file_and_configuration_guard(self):
        self.process()
        package = self.out / "manifest.json"
        original = package.read_bytes()
        row, = self.rows()
        path = self.out / row["variants"]["preview"]["path"]
        path.rename(self.root / "missing.webp")
        self.assertEqual(len(self.process(dry_run=True)["regenerated"]), 1)
        self.assertFalse(path.exists())
        self.assertEqual(len(self.process()["regenerated"]), 1)
        self.assertEqual(original, package.read_bytes())
        with self.assertRaises(ValueError):
            run(self.source, self.out)
        package.write_text("{}", encoding="utf8")
        with self.assertRaises(ValueError):
            self.process(validate_only=True)

    def test_bad_primary_and_no_upscale(self):
        self.configure(primary=["Common Kingfisher/missing.png"])
        with self.assertRaises(ValueError):
            self.process()
        self.configure()
        Image.new("RGB", (47, 47), "purple").save(self.folder / "square.webp")
        self.process()
        self.assertTrue(any(all(v["height"] == v["width"] == 47 for v in row["variants"].values())
                            for row in self.rows()))
