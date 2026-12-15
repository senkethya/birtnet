import copy
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

import species_embeddings as emb
from validate_catalogue import load_master, release_metadata, validate


class CatalogueTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.master = load_master()

    def test_source_counts_and_missing_content(self):
        metadata = release_metadata(self.master)
        self.assertEqual((metadata["recorded"], metadata["potential"]), (654, 53))
        self.assertEqual(metadata["pendingReview"], 14)
        self.assertEqual(metadata["unresolved"], 3)
        self.assertEqual(len(emb.candidates(self.master)), 707)
        self.assertEqual(len(self.master["media"]), 0)
        self.assertEqual(len(self.master["descriptions"]), 0)
        self.assertEqual(len(self.master["names"]), 0)

    def test_invalid_taxa(self):
        data = copy.deepcopy(self.master)
        first, second = data["species"][:2]
        for field, bad in (("id", second["id"]), ("scientificName", second["scientificName"]),
                           ("genusId", first["id"]), ("occurrenceStatus", "GUESS"),
                           ("taxonomyStatus", "INVALID"), ("legacyReferences", [])):
            with self.subTest(field=field):
                original = first[field]
                first[field] = bad
                with self.assertRaises(ValueError):
                    validate(data)
                first[field] = original

    def test_reordering_preserves_ids_and_row_order(self):
        data = copy.deepcopy(self.master)
        data["species"].reverse()
        self.assertEqual(emb.candidates(data), emb.candidates(self.master))

    def test_number_reuse_and_consolidation(self):
        refs = [b["legacyReferences"] for b in self.master["species"]]
        main = [[r for r in group if r["sourceId"] == "owner-v6"] for group in refs]
        self.assertEqual(sum(len(group) == 2 for group in main), 3)
        self.assertEqual({r["page"] for group in main for r in group if r["number"] == 666},
                         {106, 131})

    def test_package_guardrails(self):
        data = copy.deepcopy(self.master)
        data["species"] = data["species"][:2]
        vectors = np.eye(2, emb.DIM, dtype="<f4")
        manifest = emb.package_info(data)
        manifest.update(logitScale=100, rows=emb.mapping(data, vectors),
                        bytes=vectors.nbytes, sha256=emb.digest(vectors.tobytes()))
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            meta = folder / "manifest.json"
            binary = folder / "text.f32"
            meta.write_text(json.dumps(manifest))
            binary.write_bytes(vectors.tobytes())
            emb.validate_package(data, folder)
            for key, bad in (("rows", manifest["rows"][::-1]), ("revision", "wrong"),
                             ("dimensions", 512), ("masterSha256", "mismatch"),
                             ("datasetVersion", "old"), ("prompt", {})):
                with self.subTest(key=key):
                    meta.write_text(json.dumps({**manifest, key: bad}))
                    with self.assertRaises(ValueError):
                        emb.validate_package(data, folder)
            meta.write_text(json.dumps(manifest))
            binary.write_bytes(b"truncated")
            with self.assertRaises(ValueError):
                emb.validate_package(data, folder)
            for bad in [0, float("nan")]:
                vectors[0, 0] = bad
                binary.write_bytes(vectors.tobytes())
                manifest.update(sha256=emb.digest(vectors.tobytes()), rows=emb.mapping(data, vectors))
                meta.write_text(json.dumps(manifest))
                with self.assertRaises(ValueError):
                    emb.validate_package(data, folder)


if __name__ == "__main__":
    unittest.main()
