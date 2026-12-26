"""Validate the BirdNet Beta JSON master using only the standard library."""
import hashlib
import json
import re
import unicodedata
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


# A later occurrence confirmation must not rewrite the original migration evidence.
R15_CODES = {"mohcuc1", "orblau1", "bncjuf1"}


def confirmed_after_migration(master, bird):
    return (master["datasetVersion"] == "0.2.3" and
            bird["externalReferences"]["ebirdCode"] in R15_CODES)


def validate_history(master):
    history = master["taxonomyHistory"]
    active = {b["id"]: b for b in master["species"]}
    old_ids = unique(history, "id")
    require(len(old_ids) == 707, "Incomplete 0.1.0 history")
    unique([old["externalReferences"] for old in history], "avibaseId")
    linked = []
    for old in history:
        uid = old["id"]
        require(str(UUID(uid)) == uid and UUID(uid).version == 4, "Invalid historical UUID")
        ref = old["externalReferences"]
        require(ref["sourceId"] == "avilist-2025b", "Missing historical authority")
        relation = old["relationship"]
        targets = old["targetIds"]
        require(targets and set(targets) <= active.keys(), "Missing mapping target")
        linked.extend(targets)
        if relation == "SAME_CONCEPT":
            require(targets == [uid], "Changed stable UUID")
            require(active[uid]["externalReferences"]["avibaseId"] == ref["avibaseId"],
                    "Different concepts cannot be aliases")
        else:
            require(relation in ("SPLIT", "MERGE", "CONCEPT_CHANGE", "SOURCE_CORRECTION"),
                    "Unknown relationship")
            require(uid not in active and old["reason"], "Reused retired UUID or missing rationale")
            require(relation == "SPLIT" or len(targets) == 1, "Unexpected multiple successors")
            previous = {locator(r) for r in old["legacyReferences"]}
            current = {locator(r) for target in targets for r in active[target]["legacyReferences"]}
            require(previous == current, "Lost or reassigned source locator")
            for target in targets:
                require(target not in old_ids and active[target]["externalReferences"]["avibaseId"]
                        != ref["avibaseId"], "Changed concept needs a new UUID")
        require(all(old["occurrenceStatus"] == ("POTENTIAL" if confirmed_after_migration(master, active[t])
                                                else active[t]["occurrenceStatus"]) for t in targets),
                "Occurrence changed during migration")
    # New country records have no predecessor in the 0.1.0 migration.
    additions = {uid for uid, bird in active.items() if bird["externalReferences"]["ebirdCode"] == "pieavo1"}
    require(not additions & old_ids and set(linked) == active.keys() - additions and
            len(linked) == len(set(linked)) == 710, "Incomplete migration mapping")
    if master["datasetVersion"] in ("0.2.1", "0.2.2", "0.2.3"):
        require(len(additions) == 1, "Missing Pied Avocet")


def locator(ref):
    return ref["sourceId"], ref.get("section"), ref.get("page"), ref["number"]


def validate_khmer(master):
    species = {s["id"]: s for s in master["species"]}
    primary = set()
    owners = set()
    seen = set()
    for row in master["names"]:
        if row["languageCode"] != "km":
            continue
        uid = row["speciesId"]
        bird = species[uid]
        term = row["name"]
        require(unicodedata.normalize("NFC", term) == term and
                re.fullmatch(r"[ក-ឳ][ក-ឳា-្]*(?:[ -][ក-ឳ][ក-ឳា-្]*)*", term)
                and not re.search(r"្(?![ក-អ])", term), "Invalid Khmer spelling encoding")
        require(row["reviewStatus"] == "VERIFIED" and bird["taxonomyStatus"] == "MATCHED"
                and type(row["preferred"]) is bool and row["sourceId"] == "owner-v6"
                and row["section"] == "main" and any(
                    locator(ref) == locator(row) and not ref.get("relationship")
                    and ref["scientificName"] == row["sourceScientificName"]
                    for ref in bird["legacyReferences"]), "Incorrect Khmer source mapping")
        require((uid, term) not in seen, "Duplicate Khmer name")
        seen.add((uid, term))
        owners.add(uid)
        if row["preferred"]:
            require(uid not in primary, "Duplicate primary Khmer name")
            primary.add(uid)
    require(owners == primary, "Missing preferred Khmer name")
    if master["datasetVersion"] in ("0.2.2", "0.2.3"):
        require(len(primary) == 633 and len(seen) == 669, "Unexpected Khmer name coverage")


def validate(master):
    for field in ("schemaVersion", "datasetVersion"):
        require(re.fullmatch(r"\d+\.\d+\.\d+", master[field]), field)
    require(master["schemaVersion"] == "2.0.0" and master["class"] == "Aves", "Unexpected schema")
    sources = {s["id"]: s for s in master["sources"]}
    unique(master["sources"], "id")
    require(master["taxonomyVersion"] == "eBird/Clements v2026", "Taxonomy")
    require(sources["avilist-2025b"]["version"] == "v2025b", "History source")
    for source in ("ebird-2026", "ebird-names-2026"):
        require(sources[source]["version"] == "v2026" and
                re.fullmatch("[a-f0-9]{64}", sources[source]["sha256"]), "Source version")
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
    validate_history(master)
    for key in ("ebirdCode", "avibaseId", "sequence"):
        unique(external, key)
    references = list(master["unresolved"])
    for bird in master["species"]:
        name = bird["scientificName"]
        require(re.fullmatch(r"[A-Z][a-z]+ [a-z-]+", name), name)
        require(name.split()[0] == genera[bird["genusId"]], "Genus mismatch")
        require(bird["englishName"].strip() and bird["englishName"].isprintable(), "English name")
        require(re.fullmatch("[a-z0-9]+(-[a-z0-9]+)*", bird["slug"]), "Slug")
        external_ref = bird["externalReferences"]
        require(external_ref["sourceId"] == "ebird-2026" and
                external_ref["conceptSourceId"] == "ebird-names-2026", "Missing authority")
        require(re.fullmatch("[a-z0-9]+", external_ref["ebirdCode"]) and
                re.fullmatch("avibase-[0-9A-F]{8}", external_ref["avibaseId"]), "External ID")
        refs = bird["legacyReferences"]
        references.extend(refs)
        sections = {r["section"] for r in refs if r["sourceId"] == "owner-v6"}
        code = external_ref["ebirdCode"]
        evidence = bird.get("occurrenceEvidence")
        if confirmed_after_migration(master, bird):
            require(sections == {"additional"} and evidence == {
                "sourceId": "owner-2026-12-19", "ebirdCode": code, "status": "RECORDED"
            } and evidence["sourceId"] in sources, "Missing R15 occurrence confirmation")
            status = evidence["status"]
        elif code == "pieavo1":
            require(not refs and evidence == {"sourceId": "koh-kapik-2026", "ebirdCode": code,
                                              "status": "RECORDED", "year": 2026} and
                    evidence["sourceId"] in sources, "Missing Pied Avocet occurrence evidence")
            status = evidence["status"]
        elif code in ("bluwht1", "bluwht2", "whcfor4"):
            require(evidence == {"sourceId": "owner-2026-12-15", "ebirdCode": code,
                                 "status": "RECORDED"} and evidence["sourceId"] in sources,
                    "Missing owner confirmation")
            status = evidence["status"]
            require(sections == (set() if code == "bluwht1" else {"main"}), "Wrong source section")
        else:
            require(evidence is None and sections in ({"main"}, {"additional"}), "Source section")
            status = "RECORDED" if sections == {"main"} else "POTENTIAL"
        require(bird["occurrenceStatus"] == status, "Unsupported occurrence")
        review = any(r.get("decision") for r in refs)
        require(bird["taxonomyStatus"] == ("PENDING_REVIEW" if review else "MATCHED"), "Review state")
    by_code = {b["externalReferences"]["ebirdCode"]: b for b in master["species"]}
    thrush = next((h for h in master["taxonomyHistory"]
                   if h["externalReferences"]["avibaseId"] == "avibase-DE6C227D"), None)
    require(thrush and thrush["relationship"] == "SPLIT" and
            set(thrush["targetIds"]) == {by_code[c]["id"] for c in ("bluwht1", "bluwht2")} and
            by_code["bluwht2"]["legacyReferences"][0].get("relationship") == "BROADER_PARENT",
            "Whistling-thrush split")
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
    validate_khmer(master)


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
