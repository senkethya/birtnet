"""Validate and incrementally update the catalogue's UUID-linked knowledge collections."""
import argparse
from datetime import date
import hashlib
import json
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
import unicodedata
from uuid import UUID

from validate_catalogue import MASTER, load_master, release_metadata, require

KNOWLEDGE = MASTER.with_name("knowledge.json")
KEYS = {
    "sources": ("id",),
    "referenceTerms": ("category", "id"),
    "descriptions": ("speciesId", "languageCode"),
    "conservation": ("speciesId", "authority", "assessmentDate"),
    "identificationProfiles": ("id",),
}
BINDING = ("schemaVersion", "datasetVersion", "taxonomyVersion", "masterSha256")
REVIEWS = {"DRAFT", "PENDING_REVIEW", "VERIFIED", "APPROVED", "PUBLISHED", "REJECTED"}
CATEGORIES = {"EX", "EW", "CR", "EN", "VU", "NT", "LC", "DD", "NE"}


def distinct_object(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Duplicate JSON key {key}")
        result[key] = value
    return result


def read(path):
    data = json.loads(path.read_text(encoding="utf8"), object_pairs_hook=distinct_object)
    require(isinstance(data, dict), "Expected a JSON object")
    return data


def version(body):
    raw = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def fields(row, required, optional=""):
    require(isinstance(row, dict), "Expected an object")
    missing = set(required.split()) - row.keys()
    extra = row.keys() - set((required + " " + optional).split())
    require(not missing and not extra, f"Missing {sorted(missing)}, unexpected {sorted(extra)}")


def text(value):
    require(isinstance(value, str) and value.strip() and value == value.strip(),
            "Expected nonblank text without surrounding whitespace")
    require(unicodedata.is_normalized("NFC", value) and "\ufffd" not in value and
            all(c == "\u200b" or not unicodedata.category(c).startswith("C") for c in value)
            and value.replace("\u200b", "").strip(), "Invalid Unicode or non-NFC text")
    return value


def calendar_day(value):
    require(re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", text(value)), "Expected YYYY-MM-DD")
    return date.fromisoformat(value)


def references(values, allowed, required=False):
    require(isinstance(values, list) and (values or not required), "Expected reference list")
    ids = {text(v) for v in values}
    require(len(ids) == len(values) and ids <= allowed, "Duplicate or unknown reference")
    return ids


def index(collection, rows):
    require(isinstance(rows, list), f"{collection} must be an array")
    records = {}
    for n, row in enumerate(rows, 1):
        require(isinstance(row, dict), f"{collection} row {n} must be an object")
        key = tuple(text(row.get(k)) for k in KEYS[collection])
        require(key not in records, f"Duplicate {collection} {key}")
        records[key] = row
    return records


def validate_profile(row, terms, master, taxon_ids):
    fields(row, "id speciesId sex age season morph characteristics sourceIds reviewStatus", "subspeciesId")
    uid = UUID(row["id"])
    require(str(uid) == row["id"] and uid.version == 4, "Expected profile UUIDv4")
    require(row["id"] not in taxon_ids, "Profile UUID collides with a taxon")
    if row.get("subspeciesId") is not None:
        require(any(s["id"] == row["subspeciesId"] and s["speciesId"] == row["speciesId"]
                    for s in master.get("subspecies", [])), "Unresolved subspecies")
    for key in ("sex", "age", "season", "morph"):
        require(re.fullmatch("[A-Z][A-Z0-9_]*", text(row[key])), f"Invalid {key}")
    require(isinstance(row["characteristics"], list) and row["characteristics"], "Expected traits")
    for trait in row["characteristics"]:
        fields(trait, "bodyPartId colorIds baseColorIds patternIds markings isKeyFeature", "notes")
        require(text(trait["bodyPartId"]) in terms["bodyPart"], "Unknown body part")
        require(type(trait["isKeyFeature"]) is bool, "Expected boolean isKeyFeature")
        if trait.get("notes") is not None:
            text(trait["notes"])
        colors = references(trait["colorIds"], terms["color"])
        patterns = references(trait["patternIds"], terms["pattern"])
        base = references(trait["baseColorIds"], terms["color"])
        require(base <= colors, "Base colors missing from colorIds")
        require(isinstance(trait["markings"], list), "Expected markings")
        marked_colors = set()
        marked_patterns = set()
        for mark in trait["markings"]:
            fields(mark, "patternId colorIds")
            require(text(mark["patternId"]) in patterns, "Marking missing from patternIds")
            marked_colors.update(references(mark["colorIds"], colors))
            marked_patterns.add(mark["patternId"])
        if trait["markings"]:
            require(marked_patterns == patterns, "Patterns disagree with markings")
            if base:
                require(base | marked_colors == colors, "Colors disagree with base and markings")


def validate_content(body, master):
    species = {s["id"]: s for s in master["species"]}
    sources = {s["id"]: s for s in master["sources"]}
    for source in body["sources"]:
        fields(source, "id title authority version accessedAt notes", "url pages license")
        for value in source.values():
            text(value)
        require(source["id"] not in sources, "Cannot redefine catalogue source")
        require(re.fullmatch("[a-z0-9][a-z0-9._-]*", source["id"]), "Invalid source ID")
        require(source.get("pages") or "url" in source, "Source needs a URL or page locator")
        if "url" in source:
            require(re.fullmatch(r"https?://[^\s/]+\S*", source["url"]), "Invalid source URL")
        calendar_day(source["accessedAt"])
        sources[source["id"]] = source

    terms = {"bodyPart": set(), "color": set(), "pattern": set()}
    for term in body["referenceTerms"]:
        fields(term, "id name category sourceIds")
        require(term["category"] in terms and re.fullmatch("[a-z][a-z0-9-]*", term["id"]),
                "Invalid reference term")
        text(term["name"])
        references(term["sourceIds"], sources.keys(), True)
        terms[term["category"]].add(term["id"])

    taxon_ids = {row["id"] for key in ("orders", "families", "genera", "species", "taxonomyHistory", "subspecies")
                 for row in master.get(key, [])}
    for name in ("descriptions", "conservation", "identificationProfiles"):
        for n, row in enumerate(body[name], 1):
            try:
                bird = species.get(text(row.get("speciesId")))
                require(bird, "Unknown or retired species UUID")
                require(text(row.get("reviewStatus")) in REVIEWS, "Unknown review status")
                if name != "conservation":
                    references(row.get("sourceIds"), sources.keys(), True)
                if name == "descriptions":
                    fields(row, "speciesId languageCode overview sourceIds reviewStatus")
                    lang = row["languageCode"]
                    require(lang in ("en", "km"), "Unsupported language")
                    overview = text(row["overview"])
                    require(re.search("[ក-ឳ]" if lang == "km" else "[a-zA-Z]", overview),
                            "Overview lacks letters for selected language")
                    require(not re.search("្(?![ក-អ])", overview), "Broken Khmer coeng")
                elif name == "conservation":
                    fields(row, "speciesId authority category assessmentDate scientificName avibaseId "
                                "sourceId reviewStatus")
                    require(row["authority"] == "IUCN" and text(row["category"]) in CATEGORIES,
                            "Unknown IUCN category or authority")
                    require(row["scientificName"] == bird["scientificName"] and
                            row["avibaseId"] == bird["externalReferences"]["avibaseId"],
                            "Taxon does not match the active concept")
                    source = sources.get(text(row["sourceId"]))
                    require(source and calendar_day(row["assessmentDate"]) <= calendar_day(source["accessedAt"]),
                            "Missing source or assessment after source access")
                else:
                    validate_profile(row, terms, master, taxon_ids)
            except ValueError as exc:
                raise ValueError(f"{name} row {n}: {exc}") from exc


def merge(master, current, patch=None):
    release = release_metadata(master)
    binding = {k: release[k] for k in BINDING}
    require(not any(master.get(k) for k in KEYS if k != "sources"),
            "Knowledge collections already populated in birds.json")
    require(isinstance(current, dict) and current.keys() == set(BINDING) | KEYS.keys() | {"contentVersion"},
            "Invalid knowledge file")
    body = {k: v for k, v in current.items() if k != "contentVersion"}
    require(all(current[k] == v for k, v in binding.items()), "Incompatible knowledge release")
    require(current["contentVersion"] == version(body), "Knowledge checksum mismatch")
    if patch is not None:
        require(isinstance(patch, dict) and patch.keys() <= current.keys(), "Unexpected import fields")
        require(all(patch.get(k) == v for k, v in binding.items()), "Incompatible import release")
    changes = {}
    for name in KEYS:
        rows = index(name, current[name])
        incoming = index(name, patch.get(name, [])) if patch is not None else {}
        inserted = updated = 0
        for key, row in incoming.items():
            old = rows.get(key)
            if old == row:
                continue
            if old is not None:
                require(name not in ("sources", "referenceTerms"), f"Use a new ID for changed {name}")
                require(old.get("speciesId") == row.get("speciesId"), "Cannot reassign a profile")
                updated += 1
            else:
                inserted += 1
            rows[key] = row
        if incoming:
            changes[name] = (inserted, updated, len(incoming) - inserted - updated)
        body[name] = [rows[key] for key in sorted(rows)]
    validate_content(body, master)
    digest = version(body)
    if patch is not None:
        require(changes, "Import contains no records")
        require(re.fullmatch("[0-9a-f]{64}", text(patch.get("contentVersion"))), "Missing contentVersion")
        if digest != current["contentVersion"]:
            require(patch["contentVersion"] == current["contentVersion"],
                    "Stale contentVersion. Review against a fresh template")
    return dict(body, contentVersion=digest), changes


def run(path, master, patch=None, apply=False):
    current = read(path)
    updated, changes = merge(master, current, patch)
    if apply and changes and updated != current:
        data = json.dumps(updated, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
        with NamedTemporaryFile(dir=path.parent, delete=False) as temp:
            target = Path(temp.name)
        try:
            target.write_bytes(data.encode())
            require(read(path) == current, "Knowledge changed during import")
            target.replace(path)
        finally:
            target.unlink(missing_ok=True)
    return updated, changes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("patch", nargs="?", type=Path, help="JSON update, dry run by default")
    parser.add_argument("--apply", action="store_true", help="Atomically replace knowledge.json")
    parser.add_argument("--template", action="store_true", help="Print an empty update")
    args = parser.parse_args()
    if (args.apply and not args.patch) or (args.template and args.patch):
        parser.error("Use --template alone or PATCH [--apply]")
    try:
        master = load_master()
        result, changes = run(KNOWLEDGE, master, read(args.patch) if args.patch else None, args.apply)
        if args.template:
            print(json.dumps({k: [] if k in KEYS else v for k, v in result.items()}, indent=2))
            return
        print("Applied" if args.apply else "Dry run" if args.patch else "Validated", result["contentVersion"])
        for name in KEYS:
            print(name, len(result[name]), "total. Added, updated, unchanged:", changes.get(name, (0, 0, 0)))
    except (OSError, ValueError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
