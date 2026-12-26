import unittest

from r12 import map_species


def label(name, group="Aves"):
    return [["Animalia", "Chordata", group, "Order", "Family", *name.split()], ""]


def bird(name):
    return dict(id=name, scientificName=name, legacyReferences=[])


class MappingTest(unittest.TestCase):
    def test_only_verified_aliases_and_exact_birds_in_official_order(self):
        names = [label("Old alias"), label("Exact bird"), label("Other animal", "Mammalia"),
                 label("Split parent"), label("Duplicate name"), label("Duplicate name")]
        birds = [bird(n) for n in ["Exact bird", "New alias", "Other animal", "Split parent",
                                   "Duplicate name", "Legacy only"]]
        birds[-1]["legacyReferences"] = [{"scientificName": "Old alias"}]
        history = [
            dict(relationship="SAME_CONCEPT", targetIds=["New alias"], scientificName="Old alias"),
            dict(relationship="SPLIT", targetIds=["Split parent"], scientificName="Split parent"),
        ]
        rows, report = map_species(names, dict(species=birds, taxonomyHistory=history))
        self.assertEqual([r["id"] for r in rows], ["New alias", "Exact bird"])
        self.assertEqual([r["status"] for r in report],
                         ["exact", "synonym", "unsupported", "ambiguous", "ambiguous", "ambiguous"])

    def test_reused_taxon_is_rejected(self):
        with self.assertRaises(ValueError):
            map_species([label("Exact bird")], dict(species=[bird("Exact bird")] * 2, taxonomyHistory=[]))
