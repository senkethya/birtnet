"""Build and verify local BirdNet media packages without editing the source archive."""
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
import unicodedata
from uuid import UUID, uuid4

from PIL import Image

from photo_images import DEFAULTS, FORMATS, decode, render, settings, verify_webp
from validate_catalogue import load_master, release_metadata, require

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "private/bird-media"
SOURCE = Path("D:/birdnet-photos")
CREDITS = {"photographer": None, "copyright": None, "license": None}
SCHEMA = "1.0.0"


def normalized(name):
    text = unicodedata.normalize("NFKC", name).casefold()
    return re.sub(r"[\W_]+", " ", text.replace("'", "").replace("’", "")).strip()


def name_index(master):
    names = defaultdict(set)
    for bird in master["species"]:
        uid = bird["id"]
        names[normalized(bird["englishName"])].add(uid)
        for ref in bird["legacyReferences"]:
            if ref["sourceId"] == "owner-v6" and ref.get("englishName"):
                if not ref.get("decision") and not ref.get("relationship"):
                    names[normalized(ref["englishName"])].add(uid)
    for old in master["taxonomyHistory"]:
        # Even a single local successor does not prove equivalence after a split.
        uid = old["id"] if old["relationship"] == "SAME_CONCEPT" else None
        names[normalized(old["englishName"])].add(uid)
    for old in master["unresolved"]:
        names[normalized(old["englishName"])].add(None)
    return names


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def encode(value):
    return (json.dumps(value, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode()


def write_json(path, value):
    data = encode(value)
    if path.exists() and path.read_bytes() == data:
        return
    with NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(data)
    Path(temp.name).replace(path)


def credits(values):
    require(isinstance(values, dict) and values.keys() <= CREDITS.keys(), "Invalid credit keys")
    require(all(v is None or (isinstance(v, str) and v.strip()) for v in values.values()),
            "Credits must be nonempty strings or null")
    return CREDITS | values


def configuration(config, ids):
    keys = {"variants", "watermark", "defaults", "photos", "primary", "folders"}
    require(isinstance(config, dict) and config.keys() <= keys, "Unknown configuration field")
    defaults = credits(config.get("defaults", {}))
    photos = config.get("photos", {})
    folders = config.get("folders", {})
    primary = config.get("primary", [])
    require(isinstance(photos, dict) and isinstance(folders, dict)
            and all(v in ids for v in folders.values()), "Invalid photo or folder mapping")
    require(isinstance(primary, list) and all(isinstance(p, str) for p in primary)
            and len(set(primary)) == len(primary), "Expected unique primary paths")
    for values in photos.values():
        credits(values)
    return defaults, photos, folders, primary


def scan(source, master, folders, report):
    names = name_index(master)
    groups = defaultdict(list)
    for folder in sorted(source.iterdir()):
        if folder.is_symlink() or folder.is_junction() or not folder.is_dir():
            report["ignored"].append(folder.name)
            continue
        choices = names.get(normalized(folder.name), set())
        uid = folders.get(folder.name)
        if not uid and (len(choices) != 1 or None in choices):
            report["ambiguous" if choices else "unmatched"].append(folder.name)
            continue
        species = uid or next(iter(choices))
        report["matchedFolders"][folder.name] = species
        for path in sorted(folder.iterdir()):
            key = path.relative_to(source).as_posix()
            if path.is_symlink() or not path.is_file() or path.suffix.lower() not in FORMATS:
                report["ignored"].append(key)
                continue
            try:
                digest = sha256(path.read_bytes()).hexdigest()
            except OSError as exc:
                report["errors"].append([key, str(exc)])
                continue
            groups[digest].append((key, species))
    return groups


def asset_path(digest):
    require(re.fullmatch("[0-9a-f]{64}", digest), "Invalid asset digest")
    return f"assets/{digest}.webp"


def build_variants(output, pixels, recipe, logo):
    result = {}
    for name, (edge, quality) in recipe["variants"].items():
        data, (width, height) = render(pixels, edge, quality, recipe, logo)
        digest = sha256(data).hexdigest()
        relative = asset_path(digest)
        variant = {"path": relative, "sha256": digest, "bytes": len(data),
                   "width": width, "height": height, "quality": quality}
        verify_webp(data, variant)
        path = output / relative
        if path.exists():
            require(not path.is_symlink() and path.read_bytes() == data, "Existing asset damaged. Review separately.")
        else:
            with path.open("xb") as stream:
                stream.write(data)
        result[name] = variant
    return result


def check_files(output, row):
    variants = row["variants"]
    require(variants.keys() == DEFAULTS.keys(), "Missing variant")
    for name, variant in variants.items():
        require(variant["path"] == asset_path(variant["sha256"]), "Invalid asset path")
        path = output / variant["path"]
        require(not path.is_symlink() and max(variant["width"], variant["height"]) <= DEFAULTS[name][0],
                "Invalid derivative")
        verify_webp(path.read_bytes(), variant)


def manifest(records, release):
    active = [r["media"] for r in records.values() if r["active"]]
    body = {"schemaVersion": SCHEMA, "datasetVersion": release["datasetVersion"],
            "masterSha256": release["masterSha256"], "media": sorted(active, key=lambda m: m["id"])}
    return body | {"mediaVersion": sha256(encode(body)).hexdigest()}


def validate_package(records, release, ids, output):
    seen, primary, species = set(), set(), set()
    for uid, entry in records.items():
        row = entry["media"]
        require(str(UUID(uid)) == uid == row["id"] and UUID(uid).version == 4, "Invalid media ID")
        if not entry["active"]:
            continue
        require(row["type"] == "PHOTOGRAPH" and type(row["primary"]) is bool
                and row["watermark"] == entry["recipe"]["mode"], "Invalid media record")
        for name, (edge, quality) in entry["recipe"]["variants"].items():
            variant = row["variants"][name]
            require(variant["quality"] == quality and max(variant["width"], variant["height"]) <= edge,
                    "Variant inconsistent with recipe")
        bird = row["speciesId"]
        require(bird in ids and entry["digest"] not in seen, "Unknown species or duplicate source")
        seen.add(entry["digest"])
        species.add(bird)
        require(row["rights"] == credits(row["rights"]) and row["reviewStatus"] == "PENDING_REVIEW",
                "Invalid rights or review status")
        if row["primary"]:
            require(bird not in primary, "Multiple primaries")
            primary.add(bird)
        check_files(output, row)
    require(primary == species, "Missing primary")
    return manifest(records, release)


def select_sources(groups, records, primary, report):
    known = {r["source"] for r in records.values() if r["active"]}
    chosen = {}
    for digest, items in groups.items():
        items.sort(key=lambda item: (item[0] not in primary, item[0] not in known, item[0]))
        if len(items) > 1:
            report["duplicates"].append([p for p, _ in items])
        if len({bird for _, bird in items}) > 1:
            report["errors"].append([items[0][0], "Identical file assigned to different species"])
            continue
        key, bird = items[0]
        chosen[key] = (bird, digest)
    require(set(primary) <= chosen.keys(), "Primary missing, duplicate or unmapped")
    require(len({chosen[p][0] for p in primary}) == len(primary), "Multiple primaries for one species")
    return chosen


def assign_primary(records, requested, previous):
    by_species = defaultdict(list)
    for entry in records.values():
        if entry["active"]:
            by_species[entry["media"]["speciesId"]].append(entry)
    for entries in by_species.values():
        def priority(entry):
            return (entry["source"] not in requested, entry["media"]["id"] not in previous, entry["source"])
        min(entries, key=priority)["media"]["primary"] = True


def run(source=SOURCE, output=OUTPUT, config_path=None, dry_run=False, validate_only=False):
    master = load_master()
    release = release_metadata(master)
    ids = {b["id"] for b in master["species"]}
    source, output = source.resolve(), output.resolve()
    if output.is_relative_to(ROOT):
        require(output.is_relative_to(ROOT / "private"), "Use private/ for output inside the repository")
    require(not source.is_relative_to(output) and not output.is_relative_to(source),
            "Keep output and source trees separate")
    index = output / "registry.json"
    package = output / "manifest.json"
    assets = output / "assets"
    require(not assets.is_symlink() and not assets.is_junction() and not index.is_symlink()
            and not package.is_symlink(), "Unexpected links in output")
    require(index.exists() or not package.exists(), "Missing private registry. Restore from backup.")
    state = read_json(index) if index.exists() else {"schemaVersion": SCHEMA, "records": {}}
    require(state["schemaVersion"] == SCHEMA, "Unsupported registry schema")
    records = state["records"]
    if validate_only:
        require(read_json(package) == validate_package(records, release, ids, output),
                "Manifest differs from registry or current catalogue")
        return {"validated": sum(r["active"] for r in records.values())}

    require(source.is_dir(), f"Source directory unavailable: {source}")
    require(Path(state.get("sourceRoot", str(source))) == source,
            "Output belongs to a different archive. Use a separate output.")
    require(not state.get("configured") or config_path, "Repeat --config to preserve settings and rights")
    state.update(sourceRoot=str(source), configured=config_path is not None)
    config = read_json(config_path) if config_path else {}
    defaults, photos, folders, primary = configuration(config, ids)
    recipe, logo = settings(config, config_path.parent if config_path else source)
    report = {k: [] for k in ("new", "regenerated", "skipped", "renamed", "removed",
                              "duplicates", "ambiguous", "unmatched", "ignored", "errors")}
    report["matchedFolders"] = {}
    groups = scan(source, master, folders, report)
    chosen = select_sources(groups, records, primary, report)
    report["unusedCredits"] = sorted(photos.keys() - chosen.keys())
    previous = set()
    by_path, by_digest = {}, {}
    for uid, entry in records.items():
        bird = entry["media"]["speciesId"]
        by_path[bird, entry["source"]] = uid
        if entry["source"] not in chosen:
            by_digest[bird, entry["digest"]] = uid
        if entry["active"]:
            if entry["media"]["primary"]:
                previous.add(uid)
            if not (source / entry["source"]).is_file():
                report["removed"].append(entry["source"])
        entry["active"] = False

    for key, (bird, digest) in sorted(chosen.items()):
        uid = by_path.get((bird, key)) or by_digest.get((bird, digest))
        old = records.get(uid)
        if old and old["source"] != key:
            report["renamed"].append([old["source"], key])
            if old["source"] in report["removed"]:
                report["removed"].remove(old["source"])
        uid = uid or str(uuid4())
        rights = defaults | photos.get(key, {})
        reusable = old and old["digest"] == digest and old["recipe"] == recipe
        if reusable:
            try:
                if dry_run:
                    check_files(output, old["media"])
                else:
                    for v in old["media"]["variants"].values():
                        (output / asset_path(v["sha256"])).stat()
            except FileNotFoundError:
                reusable = False
        if reusable:
            variants = old["media"]["variants"]
            report["skipped"].append(key)
        else:
            path = source / key
            try:
                data = path.read_bytes()
                require(sha256(data).hexdigest() == digest, "Source changed during scan")
                pixels = decode(data, path.suffix.lower())
            except (OSError, ValueError, Image.DecompressionBombError) as exc:
                report["errors"].append([key, str(exc)])
                continue
            report["regenerated" if old else "new"].append(key)
            if dry_run or report["errors"]:
                pixels.close()
                continue
            assets.mkdir(parents=True, exist_ok=True)
            with pixels:
                variants = build_variants(output, pixels, recipe, logo)
        media = {"id": uid, "speciesId": bird, "type": "PHOTOGRAPH", "primary": False,
                 "reviewStatus": "PENDING_REVIEW", "rights": rights, "watermark": recipe["mode"],
                 "variants": variants}
        records[uid] = {"source": key, "digest": digest, "recipe": recipe, "active": True, "media": media}

    if dry_run or report["errors"]:
        return report
    assign_primary(records, primary, previous)
    result = validate_package(records, release, ids, output)
    output.mkdir(parents=True, exist_ok=True)
    write_json(index, state)
    write_json(package, result)
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--config", type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--validate", action="store_true")
    args = parser.parse_args()
    try:
        report = run(args.source, args.output, args.config, args.dry_run, args.validate)
    except (OSError, ValueError, KeyError, TypeError, Image.DecompressionBombError) as exc:
        print(f"Media processing stopped: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(report, indent=2))
    return 1 if report.get("errors") else 0


if __name__ == "__main__":
    sys.exit(main())
