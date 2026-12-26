"""R11 paired taxonomic retention and reduction. No species scoring."""
import csv
import json
from collections import defaultdict
from pathlib import Path

from r10_report import reduction

OUT = Path(__file__).parent / "outputs/r11/private"


def save(name, rows):
    with (OUT / (name + ".csv")).open("w", encoding="utf8", newline="") as f:
        writer = csv.DictWriter(f, rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def stats(rows):
    return dict(**reduction(rows), unrelatedPct=100*sum(x["unrelatedEliminated"] for x in rows)
                / sum(x["unrelated"] for x in rows) if rows else None)


def summarize(rows, *extra):
    fields = ("level", "method", "k", *extra)
    grouped = defaultdict(list)
    for row in rows:
        grouped[tuple(row[k] for k in fields)].append(row)
    for key, group in grouped.items():
        kept = [r for r in group if r["retained"]]
        misses = [r for r in group if not r["retained"]]
        result = dict(zip(fields, key), **stats(group), hits=len(kept), lost=len(misses),
                      rate=100*len(kept)/len(group))
        for prefix, subset in [("hit", kept), ("miss", misses)]:
            result.update({prefix+"_"+k: v for k, v in stats(subset).items()})
        for comparison in ("baseline", "description", "manual"):
            result[comparison+"Gains"] = sum(r[comparison] == 1 for r in group)
            result[comparison+"Losses"] = sum(r[comparison] == -1 for r in group)
        yield result


def main():
    report = json.loads((OUT/"cases.json").read_text(encoding="utf8"))
    rows = report.pop("cases")
    hits = {(r["sha256"],r["level"],r["method"],r["k"]): r["retained"] for r in rows}
    assert len(hits) == len(rows) == 311*24
    for r in rows:
        h, level, k = r["sha256"], r["level"], r["k"]
        assert r["candidates"] + r["eliminated"] == 623
        assert 0 <= r["unrelatedEliminated"] <= min(r["unrelated"], r["eliminated"])
        if k < 3 and r["retained"]:
            assert hits[h, level, r["method"], k+1]
        for name, method in [("baseline","Adaptive"), ("description","Adaptive+description"), ("manual","manual-only")]:
            r[name] = int(r["retained"])-hits[h, level, method, k]
    eligible = [r for r in rows if r["eligible"]]
    save("cases", rows)
    save("ineligible", [r for r in rows if not r["eligible"]])
    save("failures", [r for r in eligible if not r["retained"]])
    save("changes", [r for r in eligible if r["method"] in ("manual-only","priority-expanded")
                     and (r["baseline"] or r["description"] or r["manual"])])
    for name, fields in [("overall", ()), ("byFamily", ("family",)), ("byGenus", ("family","genus")),
                         ("bySpecies", ("family","genus","species","id"))]:
        result = list(summarize(eligible, *fields))
        save(name, result)
        report[name] = result
    assert all(r["n"] == 306 for r in report["overall"])
    (OUT/"summary.json").write_text(json.dumps(report, allow_nan=False), encoding="utf8")


if __name__ == "__main__":
    main()
