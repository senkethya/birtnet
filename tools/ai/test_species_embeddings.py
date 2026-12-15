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
        self.assertEqual((metadata["recorded"], metadata["potential"]), (658, 53))
        self.assertEqual(metadata["pendingReview"], 13)
        self.assertEqual(metadata["unresolved"], 3)
        self.assertEqual(len(emb.candidates(self.master)), 711)
        self.assertEqual(len(self.master["media"]), 0)
        self.assertEqual(len(self.master["descriptions"]), 0)
        self.assertEqual(len(self.master["names"]), 669)
        self.assertEqual(sum(row["preferred"] for row in self.master["names"]), 633)

    def test_khmer_names_are_linked_to_their_source(self):
        for field, value in (("name", "broken"), ("name", "\u1780\u17d2"), ("page", 1),
                             ("sourceScientificName", "Wrong name"), ("preferred", False)):
            data = copy.deepcopy(self.master)
            data["names"][0][field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate(data)

    def test_taxonomy_history_and_splits(self):
        active = {b["externalReferences"]["ebirdCode"]: b for b in self.master["species"]}
        history = self.master["taxonomyHistory"]
        self.assertEqual(len(history), 707)
        self.assertEqual(sum(h["relationship"] == "SAME_CONCEPT" for h in history), 694)
        for source, codes in (("Fork-tailed Swift", ["fotswi", "cooswi1"]),
                              ("Siberian Stonechat", ["sibsto1", "stonec7"]),
                              ("Blue Whistling Thrush", ["bluwht1", "bluwht2"]),
                              ("White-crowned Forktail", ["whcfor4"]),
                              ("House Swift", ["y00960"]),
                              ("Striated Heron", ["strher1"])):
            old = next(h for h in history if h["englishName"] == source)
            self.assertEqual(set(old["targetIds"]), {active[c]["id"] for c in codes})
            self.assertNotIn(old["id"], old["targetIds"])
            self.assertTrue(all(active[c]["occurrenceStatus"] == "RECORDED" for c in codes))
        self.assertEqual(active["bluwht1"]["scientificName"], "Myophonus caeruleus")
        self.assertEqual(active["bluwht2"]["scientificName"], "Myophonus flavirostris")
        self.assertEqual(active["fibflo3"]["id"], "ef3b85d1-ea41-4910-b232-2891380fce66")
        self.assertEqual(active["fibflo3"]["scientificName"], "Dicaeum cambodianum")
        self.assertNotEqual(active["fibflo3"]["id"], active["fibflo1"]["id"])

    def test_reject_wrong_taxonomy_provenance(self):
        data = copy.deepcopy(self.master)
        by_code = {b["externalReferences"]["ebirdCode"]: b for b in data["species"]}
        parent = next(h for h in data["taxonomyHistory"] if h["englishName"] == "Blue Whistling Thrush")
        for record, field, bad in (
            (parent, "relationship", "SAME_CONCEPT"),
            (parent, "targetIds", [by_code["bluwht1"]["id"]]),
            (by_code["bluwht1"], "occurrenceEvidence", None),
            (by_code["fibflo3"]["externalReferences"], "ebirdCode", "fibflo1"),
            (by_code["fibflo3"]["externalReferences"], "avibaseId", "avibase-00000000"),
        ):
            original = record[field]
            record[field] = bad
            with self.assertRaises(ValueError):
                validate(data)
            record[field] = original

    def test_pied_avocet_is_a_new_record(self):
        data = copy.deepcopy(self.master)
        bird = next(b for b in data["species"] if b["externalReferences"]["ebirdCode"] == "pieavo1")
        self.assertEqual(bird["scientificName"], "Recurvirostra avosetta")
        self.assertEqual(bird["occurrenceStatus"], "RECORDED")
        self.assertFalse(bird["legacyReferences"])
        self.assertFalse(any(bird["id"] in old["targetIds"] for old in data["taxonomyHistory"]))
        del bird["occurrenceEvidence"]
        with self.assertRaisesRegex(ValueError, "occurrence evidence"):
            validate(data)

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
        self.assertEqual(sum(len(group) == 2 for group in main), 1)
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
