"""Reconcile the pinned KH field checklist with the validated BirdNet owner catalogue."""
import argparse
import csv
import hashlib
import html
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

from audit_ebird import API_SHA, LOCAL, verify
from validate_catalogue import load_master, release_metadata, require

TARGET = Path(__file__).resolve().parents[2] / "data/occurrence/cambodia.json"
SNAPSHOT = LOCAL / "kh-printable.local"
URL = "https://ebird.org/printableList?regionCode=KH"


def regional_species():
    api = LOCAL / "ebird-2026.csv"
    verify(api, API_SHA)
    index = defaultdict(list)
    with api.open(encoding="utf-8-sig", newline="") as stream:
        for row in csv.DictReader(stream):
            index[row["COMMON_NAME"]].append(row)

    text = SNAPSHOT.read_text(encoding="utf8")
    require("<title>Checklist for Cambodia</title>" in text and "Year-round, All years" in text,
            "Expected all-years Cambodia checklist")
    labels = re.findall(r"<div class='subitem'>(.*?)</div>", text)
    categories = Counter()
    species = {}
    for label in labels:
        # The printable list has no codes. Reject ambiguous labels before mapping via eBird.
        name = html.unescape(label).strip()
        require(len(index[name]) == 1, f"Unmatched or ambiguous eBird label: {name}")
        row = index[name][0]
        categories[row["CATEGORY"]] += 1
        if row["CATEGORY"] == "species":
            code = row["SPECIES_CODE"]
            require(code not in species, f"Repeated eBird code: {code}")
            species[code] = row
    require(categories == {"species": 655, "spuh": 121, "slash": 50, "hybrid": 3},
            "Unexpected checklist coverage. Review the new snapshot.")
    return species


def reconcile(master, regional):
    groups = {key: [] for key in ("verifiedRecorded", "potentialOnly", "potentialListed",
                                  "unsupported", "unresolved")}
    remaining = dict(regional)
    for bird in master["species"]:
        code = bird["externalReferences"]["ebirdCode"]
        row = remaining.pop(code, None)
        if row:
            require((row["SCIENTIFIC_NAME"], row["COMMON_NAME"]) ==
                    (bird["scientificName"], bird["englishName"]), f"Concept mismatch: {code}")
        if bird["taxonomyStatus"] != "MATCHED":
            group = "unresolved"
        elif bird["occurrenceStatus"] == "RECORDED":
            group = "verifiedRecorded" if row else "unsupported"
        elif bird["occurrenceStatus"] == "POTENTIAL":
            require(any(r["sourceId"] == "owner-v6" and r["section"] == "additional"
                        for r in bird["legacyReferences"]), "Missing owner potential evidence")
            group = "potentialListed" if row else "potentialOnly"
        else:
            group = "unsupported"
        groups[group].append(bird["id"])
    return {k: sorted(v) for k, v in groups.items()}, sorted(remaining)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Create a candidate for review")
    args = parser.parse_args()
    master = load_master()
    regional = regional_species()
    groups, extra = reconcile(master, regional)
    report = {
        "region": "KH", "version": "2026-12-15", "source": URL,
        "sourceSha256": hashlib.sha256(SNAPSHOT.read_bytes()).hexdigest(),
        "taxonomySha256": API_SHA,
        "masterSha256": release_metadata(master)["masterSha256"],
        "regionalSpecies": len(regional), "regionalOnlyCodes": extra,
        **groups,
    }
    print({key: len(value) for key, value in groups.items()})
    print("Regional only:", ", ".join(regional[c]["COMMON_NAME"] for c in extra))
    for bird in master["species"]:
        code = bird["externalReferences"]["ebirdCode"]
        if (bird["occurrenceStatus"] == "RECORDED") != (code in regional):
            print(bird["occurrenceStatus"], bird["taxonomyStatus"], code, bird["englishName"])
    if args.write:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_text(json.dumps(report, indent=2) + "\n", encoding="utf8", newline="\n")
    else:
        require(json.loads(TARGET.read_text(encoding="utf8")) == report, "Occurrence snapshot changed")


if __name__ == "__main__":
    main()
