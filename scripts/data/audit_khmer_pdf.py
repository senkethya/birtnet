"""Independently compare the v6 printed Khmer glyphs with the master and review log."""
import argparse
from collections import defaultdict
from hashlib import sha256
from itertools import groupby
from pathlib import Path
import re
from unittest.mock import patch

import pdfplumber
from pdfminer.pdffont import PDFCIDFont
import uharfbuzz as hb

from validate_catalogue import load_master, require

REPORT = Path(__file__).resolve().parents[2] / "docs/research/BETA-03A.1-Khmer-Bird-Names.md"
FONT_SHA = "4d86384ad187568003ccb7d53ff81478c9ed5a55fc630a6a03e27bd12acc971d"
ORIGINAL = PDFCIDFont.to_unichr


def glyph_id(font, cid):
    # A private-use code point transports the original CID through pdfminer in memory only.
    if "KhmerOSbattambang" in str(font.fontname):
        return chr(0xE000 + cid)
    return ORIGINAL(font, cid)


def expected(master):
    cells = defaultdict(list)
    for row in master["names"]:
        if row["languageCode"] == "km":
            cells[row["page"], row["number"]].append(row)
    labels = {}
    for key, rows in cells.items():
        ordered = sorted(rows, key=lambda row: not row["preferred"])
        labels[key] = " ឬ ".join(row["name"] for row in ordered)
    for line in REPORT.read_text(encoding="utf8").splitlines():
        match = re.match(r"^\| (\d+) / (\d+) \| [^|]+ \| ([^|]+) \|", line)
        if match:
            key = int(match[1]), int(match[2])
            require(key not in labels, f"Duplicate cell {key}")
            labels[key] = match[3]
    require(len(labels) == 657, "Incomplete numbered Khmer cells")
    return labels


def printed(page):
    numbers = defaultdict(str)
    for c in page.chars:
        if 18 < c["x0"] < 45 and c["text"].isdigit():
            numbers[c["top"]] += c["text"]
    lines = {int(n): [] for n in numbers.values()}
    for c in page.chars:
        if "KhmerOSbattambang" not in c["fontname"] or not 48 <= c["x0"] < 189:
            continue
        # The Khmer baseline lies about two points below the number.
        top = c["top"] - 2
        nearest = min(numbers, key=lambda y: abs(top - y))
        number = int(numbers[nearest]) if abs(top - nearest) <= 15 else None
        cid = ord(c["text"]) - 0xE000
        # pdfplumber normalizes the single ASCII hyphen in no. 238.
        lines.setdefault(number, []).append(14 if c["text"] == "-" else cid)
    return lines


def compare(pdf_path, font_path):
    master = load_master()
    source = next(s for s in master["sources"] if s["id"] == "owner-v6")
    require(sha256(pdf_path.read_bytes()).hexdigest() == source["sha256"], "Wrong PDF")
    raw = font_path.read_bytes()
    require(sha256(raw).hexdigest() == FONT_SHA, "Wrong font")
    font = hb.Font(hb.Face(raw))
    labels = expected(master)
    labels[110, None] = "ខ្លែងត្រចៀកខ្មៅ"
    blanks = 0
    with patch.object(PDFCIDFont, "to_unichr", glyph_id), pdfplumber.open(pdf_path) as pdf:
        for page in range(104, 148):
            for number, ids in printed(pdf.pages[page - 1]).items():
                if not ids:
                    require(page >= 144 and number in range(1, 55), "Unexpected blank")
                    blanks += 1
                    continue
                text = labels.pop((page, number))
                buffer = hb.Buffer()
                buffer.add_str(text)
                buffer.guess_segment_properties()
                hb.shape(font, buffer)
                actual = [g.codepoint for g in buffer.glyph_infos]
                compact = [item for gid, group in groupby(ids) for item in ([1] if gid == 1 else group)]
                if compact and compact[0] == 1:
                    compact.pop(0)
                if compact and compact[-1] == 1:
                    compact.pop()
                require(actual == compact, f"Glyph mismatch at {page}/{number}")
    require(not labels and blanks == 54, "Unexpected table coverage")
    print("Glyph check passed for 657 numbered cells, one unnumbered cell and 54 blanks")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("font", type=Path)
    args = parser.parse_args()
    compare(args.pdf, args.font)
