"""Audit the local release against Cornell's pinned eBird v2026 species and concept files."""
import csv
import hashlib
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

from validate_catalogue import load_master, require

LOCAL = Path(__file__).resolve().parents[2] / "tools/ai/outputs"
API_SHA = "383f59e7c52b41c3826201bf22861e4876e12bbcae77696e38b3668095d1eaf4"
BOOK_SHA = "989a1c4e9524c6b0fb3b8a69f99bad98f80706cd183e934bc620c6dd24e70e62"


def verify(path, digest):
    with path.open("rb") as stream:
        require(hashlib.file_digest(stream, "sha256").hexdigest() == digest, f"Source changed: {path.name}")


def sparse_rows(path):
    # Sparse tab of Cornell's pinned 27 October workbook, columns A-H only.
    with ZipFile(path) as book:
        strings = ["".join(node.itertext()) for node in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        with book.open("xl/worksheets/sheet1.xml") as sheet:
            for _, row in ET.iterparse(sheet):
                if not row.tag.endswith("}row"):
                    continue
                values = {}
                for cell in row:
                    column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
                    if column not in ("A", "B", "C", "D", "E", "F", "G", "H"):
                        break
                    value = cell.findtext("{*}v")
                    if value:
                        values[column] = strings[int(value)] if cell.get("t") == "s" else value
                row.clear()
                if values.get("B") == "species":
                    yield values


def authority():
    api = LOCAL / "ebird-2026.csv"
    book = LOCAL / "ebird-names-2026.xlsx"
    verify(api, API_SHA)
    verify(book, BOOK_SHA)
    with api.open(encoding="utf-8-sig", newline="") as stream:
        rows = [r for r in csv.DictReader(stream) if r["CATEGORY"] == "species"]
    by_code = {r["SPECIES_CODE"]: r for r in rows}
    require(len(rows) == len(by_code) == 11201, "Unexpected eBird species coverage")
    concepts = {}
    for row in sparse_rows(book):
        code = row["C"]
        api_row = by_code[code]
        require("concept" not in api_row and row["D"] not in concepts, "Duplicate concept or code")
        require((row["E"], row["F"], row["G"], row["H"].split(" (")[0]) ==
                tuple(api_row[k] for k in ("COMMON_NAME", "SCIENTIFIC_NAME", "ORDER", "FAMILY_SCI_NAME")),
                f"Cornell source disagreement for {code}")
        api_row["concept"] = row["D"]
        concepts[row["D"]] = code
    require(len(concepts) == len(by_code), "Incomplete concept workbook")
    return by_code, concepts


def audit(master):
    rows, concepts = authority()
    sources = {s["id"]: s for s in master["sources"]}
    require(sources["ebird-2026"]["sha256"] == API_SHA and
            sources["ebird-names-2026"]["sha256"] == BOOK_SHA, "Source pins")
    genera = {g["id"]: g for g in master["genera"]}
    families = {f["id"]: f for f in master["families"]}
    orders = {o["id"]: o for o in master["orders"]}
    for bird in master["species"]:
        ref = bird["externalReferences"]
        row = rows[ref["ebirdCode"]]
        family = families[genera[bird["genusId"]]["familyId"]]
        require((row["COMMON_NAME"], row["SCIENTIFIC_NAME"], row["concept"], row["FAMILY_SCI_NAME"],
                 row["ORDER"], int(float(row["TAXON_ORDER"]))) ==
                (bird["englishName"], bird["scientificName"], ref["avibaseId"], family["scientificName"],
                 orders[family["orderId"]]["scientificName"], ref["sequence"]), bird["id"])
    for old in master["taxonomyHistory"]:
        same = old["externalReferences"]["avibaseId"] in concepts
        if old["relationship"] == "SOURCE_CORRECTION":
            require(concepts.get(old["externalReferences"]["avibaseId"]) == "strher2" and
                    old["targetIds"] == [b["id"] for b in master["species"]
                                         if b["externalReferences"]["ebirdCode"] == "strher1"],
                    "Incorrect Little Heron correction")
        else:
            require(same == (old["relationship"] == "SAME_CONCEPT"), old["id"])
    print("Verified", len(rows), "Cornell species and", len(master["species"]), "active mappings")


if __name__ == "__main__":
    audit(load_master())
