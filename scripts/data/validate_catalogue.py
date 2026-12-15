"""Validate the BirdNet Beta JSON master using only the standard library."""
import hashlib
import json
import re
from pathlib import Path
from uuid import UUID

MASTER = Path(__file__).resolve().parents[2] / "data/master/birds.json"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def unique(rows, field):
    values = [r[field] for r in rows]
    require(all(values) and len(values) == len(set(values)), f"Missing or duplicate {field}")
    return set(values)


def validate(master):
    for field in ("schemaVersion", "datasetVersion"):
        require(re.fullmatch(r"\d+\.\d+\.\d+", master[field]), field)
    require(master["schemaVersion"] == "1.0.0" and master["class"] == "Aves", "Unexpected schema")
    sources = {s["id"]: s for s in master["sources"]}
    unique(master["sources"], "id")
    require(master["taxonomyVersion"] == "AviList " + sources["avilist-2025b"]["version"], "Taxonomy")
    parent_ids = set()
    all_ids = set()
    for key, link in (("orders", None), ("families", "orderId"), ("genera", "familyId"),
                      ("species", "genusId")):
        rows = master[key]
        ids = unique(rows, "id")
        unique(rows, "scientificName")
        for uid in ids:
            require(str(UUID(uid)) == uid and UUID(uid).version == 4, "Expected canonical UUIDv4")
        require(not ids & all_ids, "UUID shared across ranks")
        if link:
            require({row[link] for row in rows} == parent_ids, f"Orphan or invalid {link}")
        parent_ids = ids
        all_ids.update(ids)
    genera = {g["id"]: g["scientificName"] for g in master["genera"]}
    unique(master["species"], "englishName")
    unique(master["species"], "slug")
    external = [s["externalReferences"] for s in master["species"]]
    codes = [r for r in external if r["cornellCode"] is not None]
    if codes:
        unique(codes, "cornellCode")
    for key in ("avibaseId", "sequence"):
        unique(external, key)
    references = list(master["unresolved"])
    for bird in master["species"]:
        name = bird["scientificName"]
        require(re.fullmatch(r"[A-Z][a-z]+ [a-z-]+", name), name)
        require(name.split()[0] == genera[bird["genusId"]], "Genus mismatch")
        require(bird["englishName"].strip() and bird["englishName"].isprintable(), "English name")
        require(re.fullmatch("[a-z0-9]+(-[a-z0-9]+)*", bird["slug"]), "Slug")
        require(bird["externalReferences"]["sourceId"] == "avilist-2025b", "Missing authority")
        refs = bird["legacyReferences"]
        references.extend(refs)
        sections = {r["section"] for r in refs if r["sourceId"] == "owner-v6"}
        require(sections in ({"main"}, {"additional"}), "Ambiguous or missing section")
        status = "RECORDED" if sections == {"main"} else "POTENTIAL"
        require(bird["occurrenceStatus"] == status, "Unsupported occurrence")
        review = any(r.get("decision") for r in refs)
        require(bird["taxonomyStatus"] == ("PENDING_REVIEW" if review else "MATCHED"), "Review state")
    require(all(r.get("reason") for r in master["unresolved"]), "Missing review reason")
    locators = set()
    for ref in references:
        require(ref["sourceId"] in sources and ref["englishName"], "Source")
        if ref["sourceId"] == "owner-v6":
            require(104 <= ref["page"] <= 147 and ref["scientificName"], "PDF reference")
            locator = (ref["section"], ref["page"], ref["number"])
        else:
            require(ref["sourceId"] == "prototype", "Unknown legacy source")
            locator = ("prototype", ref["number"])
        require(locator not in locators, f"Repeated source row {locator}")
        locators.add(locator)
    # Verify the actual v6 numbering including both rows printed as 666.
    main = sorted(loc[2] for loc in locators if loc[0] == "main")
    require(main == [i for i in range(1, 667) if i not in range(429, 448, 2)] + [666], "Main coverage")
    require(sorted(loc[2] for loc in locators if loc[0] == "additional") == list(range(1, 55)),
            "Additional coverage")
    require({loc[1] for loc in locators if loc[0] == "prototype"} == {1245, 12456, 124567, 1245678},
            "Prototype coverage")
    for key in ("names", "descriptions", "media"):
        for row in master[key]:
            require(row["speciesId"] in parent_ids and row["sourceId"] in sources, key)
            if key != "media":
                require(row["languageCode"] in ("en", "km"), "Language")
            else:
                require(row.get("rights"), "Missing media rights")


def release_metadata(data):
    encoded = json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()
    return {
        "file": "birds.json",
        "datasetVersion": data["datasetVersion"],
        "schemaVersion": data["schemaVersion"],
        "taxonomyVersion": data["taxonomyVersion"],
        "masterSha256": hashlib.sha256(encoded).hexdigest(),
        "speciesCount": len(data["species"]),
        "recorded": sum(s["occurrenceStatus"] == "RECORDED" for s in data["species"]),
        "potential": sum(s["occurrenceStatus"] == "POTENTIAL" for s in data["species"]),
        "pendingReview": sum(s["taxonomyStatus"] == "PENDING_REVIEW" for s in data["species"]),
        "unresolved": len(data["unresolved"]),
    }


def load_master(path=MASTER):
    data = json.loads(path.read_text(encoding="utf8"))
    validate(data)
    manifest = json.loads(path.with_name("manifest.json").read_text(encoding="utf8"))
    require(manifest == release_metadata(data), "Master does not match reviewed release manifest")
    return data


if __name__ == "__main__":
    print("Validated species:", len(load_master()["species"]))
