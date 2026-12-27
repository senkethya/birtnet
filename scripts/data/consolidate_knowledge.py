"""BR-11.1. Run from the repository root. Never write into a source dataset."""
import argparse
import csv
import io
import json
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path

VERSION = "V1.0.0-alpha.1"
OUT = Path("data/species-knowledge") / VERSION
OUTPUTS = Path("tools/ai/outputs")
ROLES = ("general", "male", "female", "juvenile")
POSITIONS = [f"P{i}" for i in range(1, 10)]


def read(path):
    return Path(path).read_bytes()


def load(path):
    return json.loads(read(path).decode("utf-8-sig"))


def encode(value):
    return (json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n").encode()


def digest(path):
    return sha256(read(path)).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def index(rows, field="id"):
    result = {row[field]: row for row in rows}
    require(len(result) == len(rows), f"Duplicate {field}")
    return result


def select(row, *fields):
    return {field: row[field] for field in fields}


def sources(owner):
    paths = {
        "input": OUTPUTS / "r17.2/R17.2-species-knowledge-input-711.json",
        "draft": Path("R17.2-species-knowledge-draft-711.json"),
        "groups": Path("data/taxonomy-names.json"),
        "registry": Path("src/app/p9.json"),
        "generator": Path("src/modules/identification/finalSelection.ts"),
        "p9": Path("src/modules/identification/p9.ts"),
        "owner": owner,
        "freeze": OUTPUTS / "r15.5/manifest.json",
        "vectors": OUTPUTS / "r15.5/representation-provenance.csv",
    }
    snapshot = load(paths["input"])
    for key, ref in snapshot["sources"].items():
        paths[key] = Path(ref["file"])
        require(digest(paths[key]) == ref["sha256"], f"Changed historical input {key}")
    checks = {k: digest(p) for k, p in paths.items()}
    require(checks["freeze"] == "8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983", "R15.5 manifest")
    frozen = load(paths["freeze"])["sha256"]
    for key in ("R15.5", "vectors"):
        require(checks[key] == frozen[paths[key].name], key)
    require(checks["input"] == load(paths["draft"])["sourceInput"]["sha256"], "R17.2 input")
    require(checks["owner"] == load(paths["C-V08.runtime"])["review"], "Different owner revision")
    inventory = {k: {"file": "local:birdnet-traits.json" if k == "owner" else p.as_posix(),
                     "sha256": checks[k]} for k, p in paths.items()}
    return paths, inventory


def prompts(row, profile, native, archives):
    frozen = row["existingP1ToP9"]
    require(frozen["registered"] == bool(profile) and frozen["registration"] == profile, "Registration")
    saved = frozen["prompts"]
    require(native == saved["P1"]["text"], row["englishName"])
    result = {"nativeReconstruction": native, "registration": None, "overrides": None}
    if profile:
        for key in ("birdType", "characteristics"):
            require(profile[key] == row["diagnosticProfile"][key], key)
        result["registration"] = select(profile, "version", "review", "source", "row", "sha256")
        result["overrides"] = {}
        for offset, pos in enumerate(POSITIONS):
            original = archives[profile["version"]][profile["row"] - 8 + offset]
            require(original["uuid"] == row["speciesId"] and original["position"] == pos, pos)
            fields = ("text", "tokens", "vectorSha256")
            require(select(saved[pos], *fields) == select(original, *fields), pos)
            result["overrides"][pos] = select(original, *fields)
        require(profile["text"] == saved["P9"]["text"] and
                profile["sha256"] == saved["P9"]["vectorSha256"], "P9")
    return result


def compile_data(paths):
    def data(key):
        return load(paths[key])

    def species(key):
        return index(data(key)["species"], "speciesId")

    master = data("master")
    ids = set(index(master["species"]))
    require(len(ids) == 711, "Catalogue size")
    require(not master["descriptions"] and not any(data("knowledge")[key] for key in
            ("descriptions", "identificationProfiles", "conservation")), "Review new master content")
    original, updated = species("C-V09.0"), species("C-V09.1")
    snapshot, drafts, patch = species("input"), species("draft"), species("C-V10.0")
    traits = index(data("C-V08")["species"])
    require(traits == index(data("C-V08.R11")["species"]), "R11 differences")
    owner = index(data("owner")["entries"])
    profiles = index(data("registry")["profiles"])
    native = data("R16.4")["rows"]
    archives = {p["version"]: data(p["version"])["prompts"] for p in profiles.values()}
    vectors = index(list(csv.DictReader(read(paths["vectors"]).decode("utf-8-sig").splitlines())))
    for source in (original, updated, snapshot, drafts, native, vectors):
        require(set(source) == ids, "UUID coverage")
    require(set(owner) <= set(traits) <= ids and set(profiles) <= ids and set(patch) <= ids, "Orphan")
    names = defaultdict(list)
    for name in master["names"]:
        require(name["speciesId"] in ids and name["languageCode"] == "km", "Name")
        names[name["speciesId"]].append({k: v for k, v in name.items() if k != "speciesId"})
    taxonomy = select(master, "taxonomyVersion", "datasetVersion", "class", "orders", "families", "genera")
    taxonomy.update(select(next(iter(updated.values()))["taxonomy"], "kingdom", "phylum"))
    groups = data("groups")["names"]
    for table in ("families", "genera"):
        for group in taxonomy[table]:
            group["commonNames"] = groups.get(group["id"])
    genus = index(taxonomy["genera"])
    family = index(taxonomy["families"])
    orders = index(taxonomy["orders"])
    records, conflicts, collisions = [], [], defaultdict(list)
    for bird in master["species"]:
        uid = bird["id"]
        row, old, foundation = drafts[uid], snapshot[uid], updated[uid]
        research = old["research"]
        for source in (row, old, foundation, traits.get(uid), owner.get(uid), patch.get(uid)):
            if source:
                for field in ("scientificName", "englishName"):
                    require(bird[field] == source[field], uid)
        g = genus[bird["genusId"]]
        f = family[g["familyId"]]
        order = orders[f["orderId"]]
        tax = foundation["taxonomy"]
        for level, ref in (("order", order), ("family", f), ("genus", g)):
            require(tax[level+"Id"] == ref["id"] and tax[level] == ref["scientificName"], uid)
        require(tax["className"] == taxonomy["class"] and tax["ebirdCode"] == bird["externalReferences"]["ebirdCode"], uid)
        require(row["khmerName"] == next((n["name"] for n in names[uid] if n["preferred"]), None), uid)
        require(row["existingP1ToP9"] == old["p1ToP9"], uid)
        if row["occurrenceStatus"] != bird["occurrenceStatus"]:
            conflicts.append({"speciesId": uid, "englishName": bird["englishName"], "field": "occurrenceStatus",
                              "selected": {"master": bird["occurrenceStatus"]},
                              "alternative": {"C-V09.1.stagedStatus": foundation["occurrenceSnapshot"]["stagedStatus"],
                                              "input": old["occurrenceStatus"], "draft": row["occurrenceStatus"]}})
        prose = foundation["knowledge"] or {}
        require(foundation["knowledgeReview"] == row["existingKnowledgeReview"]["knowledge"], uid)
        require(not row["publicationApproved"] and not foundation["knowledgeReview"]["ownerReviewed"], uid)
        if original[uid]["knowledge"]:
            require(original[uid]["knowledge"] == prose, "C-V09 regression")
        if prose:
            for field in ("description", "identificationTips"):
                require(prose[field] == row[field], field)
        human = select(row, "description", "descriptionStatus", "identificationTips", "identificationTipsStatus",
                       "identificationDifficulty", "identificationCaution", "additionalIdentificationNote",
                       "plumageScopeNote", "seasonalNote", "comparisonCandidates", "sourceRefs")
        human.update({k: prose.get(k) or None for k in ("habitat", "behaviour", "similarSpecies",
                                                       "plumageVariants", "identificationLimitations")})
        human["foundationRefs"] = prose.get("sourceRefs")
        human.update(fullSpeciesAccount=None, language="en", khmer=None, voice=None, seasonalPlumage=None,
                     source="C-V09.1" if prose else "draft")
        appearance = {}
        raw = traits.get(uid, {})
        approved = research.get("AI-A06.1", {})
        for role in ROLES:
            candidates = {key: value for key, value in (
                ("owner", owner.get(uid, {}).get(role)), ("AI-A06.1", approved.get(role)),
                ("C-V08", raw.get("sourceTraits", {}).get(role))) if value}
            key = next(iter(candidates), None)
            chosen = candidates.get(key)
            review = {"owner": "owner", "AI-A06.1": "research", "C-V08": "draft", None: None}[key]
            appearance[role] = {"description": prose.get("appearance", {}).get(role),
                                "fieldMarks": chosen, "source": key, "fieldMarkReview": review}
            alternatives = {k: v for k, v in candidates.items() if v != chosen}
            if alternatives:
                conflicts.append({"speciesId": uid, "englishName": bird["englishName"],
                                  "field": "appearance."+role+".fieldMarks", "selected": {key: chosen},
                                  "alternative": alternatives})
        for key in ("AI-A02.1", "AI-A06.2A"):
            past = research.get(key)
            if past and past["status"] == "approved":
                require(all(past[k] == owner[uid][k] for k in ROLES), uid)
        if uid in owner:
            require(owner[uid]["status"] == "approved" and all(owner[uid][k] ==
                    research["C-V08.runtime"]["descriptions"][k] for k in ROLES), uid)
        if approved:
            require(approved["status"] == "approved", uid)
        probe = patch.get(uid)
        if probe:
            require(probe["variants"] == row["existingDiagnosticDrafts"] and
                    probe["identificationTipDraft"] == row["existingIdentificationTipDraft"], uid)
        # Only reference explicit plumage observations. A general warning is not evidence.
        seasonal = [f"/appearance/{role}/fieldMarks/{j}" for role in ROLES
                    for j, text in enumerate(appearance[role]["fieldMarks"] or [])
                    if "breeding" in text or "seasonally" in text]
        if probe:
            seasonal += [f"/ai/probe/variants/{j}" for j, v in enumerate(probe["variants"])
                         if "breeding" in v["scope"]]
        if "Breeding males" in human["description"]:
            seasonal.append("/human/description")
        for j, tip in enumerate(human["identificationTips"]):
            if any(term in tip["whatToLookFor"] for term in
                   ("restricted to breeding plumage", "useful in breeding males", "associated with breeding male plumage")):
                seasonal.append(f"/human/identificationTips/{j}/whatToLookFor")
        human["seasonalPlumage"] = seasonal or None
        diagnostic = row["diagnosticProfile"]
        collisions[(diagnostic["birdType"], *diagnostic["characteristics"])].append(uid)
        vector = vectors[uid].copy()
        vector["index"] = int(vector["index"]) if vector["index"] else None
        vector["offset"] = int(vector["offset"])
        require(vector["scientificName"] == bird["scientificName"], uid)
        record = select(bird, "id", "englishName", "scientificName", "genusId", "taxonomyStatus", "occurrenceStatus")
        record.update(ebirdCode=tax["ebirdCode"], khmerNames=names[uid] or None, human=human,
                      appearance=appearance, ai={
                          "diagnosticProfile": diagnostic,
                          "reviewNotes": raw.get("reviewNotes") or None,
                          "candidateAdditions": raw.get("candidateAdditions") or None,
                          "ownerExperimentPrompts": raw.get("ownerExperimentPrompts") or None,
                          "probe": select(probe, "reviewStatus", "variants", "identificationTipDraft",
                                          "sourceUrls", "diagnosticProbePolicy", "allowAutomaticOverride") if probe else None,
                          "prompts": prompts(row, profiles.get(uid), native[uid]["prompt"], archives),
                          "frozenVector": select(vector, "index", "source", "policy", "offset", "sha256"),
                      }, review=select(row, "existingKnowledgeReview", "sourceReviewStatus", "publicationApproved"),
                      provenance={
                          "ownerSources": owner[uid]["sources"] if uid in owner else None,
                          "researchSources": approved.get("sources"),
                          "previousResearchSourceUrls": row["previousResearchSourceUrls"],
                          "researchKeys": list(research), "promptHistoryKeys": list(old["promptHistory"] or {}),
                      })
        records.append(record)
    shared = [{"birdType": k[0], "characteristics": list(k[1:]), "speciesIds": v}
              for k, v in collisions.items() if len(v) > 1]
    return {"version": VERSION, "schemaVersion": "1.0.0", "taxonomy": taxonomy,
            "references": {"C-V09.1": data("C-V09.1")["sources"], "draft": data("draft")["references"]},
            "species": records}, {"pendingReview": conflicts, "sharedDiagnostics": shared}

def coverage(record):
    h, ai = record["human"], record["ai"]
    registered = bool(ai["prompts"]["registration"])
    values = {
        "englishName": "catalogue", "scientificName": "catalogue",
        "khmerNames": "verified" if record["khmerNames"] else None,
        "taxonomy": record["taxonomyStatus"], "occurrence": record["occurrenceStatus"],
        "diagnostics": "research" if registered else "draft",
        "P1-P9": "research" if registered else "draft",
        "registeredOverrides": "research" if registered else None,
        "probe": "draft" if ai["probe"] else None,
        "fullSpeciesAccount": "draft" if h["fullSpeciesAccount"] else None,
        "reviewNotes": "draft" if ai["reviewNotes"] else None,
        "candidateAdditions": "draft" if ai["candidateAdditions"] else None,
        "ownerExperimentPrompts": "draft" if ai["ownerExperimentPrompts"] else None,
        "fullerDescription": "draft" if h["source"] == "C-V09.1" else None,
    }
    for k in ("description", "khmer", "identificationTips", "habitat", "behaviour", "voice",
              "similarSpecies", "plumageVariants", "seasonalPlumage", "seasonalNote",
              "identificationLimitations", "identificationCaution", "additionalIdentificationNote",
              "comparisonCandidates", "plumageScopeNote"):
        values[k] = "draft" if h[k] else None
    for role, fields in record["appearance"].items():
        status = fields["fieldMarkReview"]
        prose = "draft" if fields["description"] else None
        values[role+"Description"] = prose
        values[role+"Marks"] = status
        values[role] = status or prose
    return {k: v or "missing" for k, v in values.items()}


def reports(dataset, conflicts):
    issues = defaultdict(list)
    for issue in conflicts["pendingReview"]:
        issues[issue["speciesId"]].append(issue["field"])
    for collision in conflicts["sharedDiagnostics"]:
        for uid in collision["speciesIds"]:
            issues[uid].append("sharedDiagnostics")
    stats = defaultdict(Counter)
    stream = io.StringIO()
    for i, record in enumerate(dataset["species"]):
        row = select(record, "id", "englishName", "scientificName")
        for section, status in coverage(record).items():
            row[section] = status
            stats[section][status] += 1
        row["reviewFlags"] = "|".join(issues[record["id"]])
        if not i:
            writer = csv.DictWriter(stream, fieldnames=list(row), lineterminator="\n")
            writer.writeheader()
        writer.writerow(row)
    for counts in stats.values():
        counts["available"] = 711 - counts["missing"]
        for status in ("missing", "draft", "owner", "research"):
            counts.setdefault(status, 0)
    for table in ("families", "genera"):
        for lang in ("en", "km"):
            groups = dataset["taxonomy"][table]
            count = sum(bool((g["commonNames"] or {}).get(lang)) for g in groups)
            stats[table+"."+lang] = {"available": count, "missing": len(groups)-count}
    return stats, stream.getvalue().encode()


def arguments():
    parser = argparse.ArgumentParser()
    parser.add_argument("--owner", type=Path, default=Path.home() / "Downloads/birdnet-traits.json")
    parser.add_argument("--check", action="store_true", help="Rebuild in memory and compare byte for byte")
    return parser.parse_args()


def build(owner):
    paths, inventory = sources(owner)
    dataset, issues = compile_data(paths)
    rows = dataset["species"]
    stats, csv_bytes = reports(dataset, issues)
    artifacts = {"species.json": encode(dataset), "source-inventory.json": encode(inventory),
                 "merge-conflicts.json": encode(issues), "completeness.csv": csv_bytes,
                 "schema.json": read(OUT / "schema.json")}
    manifest = {
        "name": "BirdNet Species Knowledge", "version": VERSION, "schemaVersion": dataset["schemaVersion"],
        "created": "2026-12-26", "speciesCount": len(rows), "uniqueSpeciesIds": len({r["id"] for r in rows}),
        "duplicateRecords": len(rows) - len({r["id"] for r in rows}), "publicationApproved": sum(r["review"]["publicationApproved"] for r in rows),
        "sourceDatasets": {k: v["sha256"] for k, v in inventory.items()},
        "sha256": {name: sha256(content).hexdigest() for name, content in artifacts.items()},
        "coverage": stats, "sourceReviewStatus": Counter(r["review"]["sourceReviewStatus"] for r in rows),
        "diagnosticReviewStatus": Counter(r["ai"]["diagnosticProfile"]["status"] for r in rows),
        "frozenRepresentations": Counter(r["ai"]["frozenVector"]["source"] for r in rows),
        "fieldDifferences": len(issues["pendingReview"]), "sharedDiagnostics": len(issues["sharedDiagnostics"]),
    }
    artifacts["manifest.json"] = encode(manifest)
    return artifacts


def main():
    args = arguments()
    artifacts = build(args.owner)
    for filename, content in artifacts.items():
        path = OUT / filename
        if args.check or path.exists():
            require(read(path) == content, f"{path} differs. Preserve this release and investigate.")
    if not args.check:
        for filename, content in artifacts.items():
            if not (OUT / filename).exists():
                with (OUT / filename).open("xb") as target:
                    target.write(content)
    print(VERSION, sha256(artifacts["species.json"]).hexdigest())


if __name__ == "__main__":
    main()
