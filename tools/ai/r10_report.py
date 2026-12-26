"""Tabulate taxonomic gates without reading any species scores."""
import csv
import json
from collections import defaultdict
from pathlib import Path
from statistics import mean, median

OUT = Path(__file__).parent / "outputs/r10/private"


def save(name, rows):
    with (OUT / (name + ".csv")).open("w", encoding="utf8", newline="") as f:
        writer = csv.DictWriter(f, rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def reduction(rows):
    counts = [x["candidates"] for x in rows]
    return dict(n=len(rows), retainedTotal=sum(counts), mean=mean(counts) if rows else None,
                median=median(counts) if rows else None, eliminated=sum(x["eliminated"] for x in rows),
                eliminatedPct=mean(x["eliminatedPct"] for x in rows) if rows else None,
                unrelatedEliminated=sum(x["unrelatedEliminated"] for x in rows),
                meanUnrelated=mean(x["unrelatedEliminated"] for x in rows) if rows else None)


def summarize(rows, *keys):
    groups = defaultdict(list)
    fields = (*keys, "level", "method", "k")
    for r in rows:
        groups[tuple(r[key] for key in fields)].append(r)
    results = []
    for key, group in groups.items():
        hits = [x for x in group if x["retained"]]
        safe = {"success_"+k: v for k, v in reduction(hits).items()}
        results.append(dict(zip(fields, key), **reduction(group), **safe,
                            retrievalRate=mean(x["retrieved"] for x in group),
                            retentionRate=len(hits)/len(group),
                            lost=sum(x["eligible"] and not x["retained"] for x in group)))
    return results


def comparisons(rows):
    control = {(r["sha256"], r["level"], r["k"]): r for r in rows if r["method"] == "Adaptive"}
    for r in rows:
        if r["method"] == "Adaptive+description":
            old = control[r["sha256"], r["level"], r["k"]]
            yield dict(**r, original=old["selected"], originalCount=old["candidates"],
                       delta=int(r["retained"])-int(old["retained"]))


def main():
    data = json.loads((OUT/"cases.json").read_text(encoding="utf8"))
    cases = data.pop("cases")
    eligible = [x for x in cases if x["eligible"]]
    outside = [x for x in cases if not x["eligible"]]
    assert len({(x["sha256"], x["level"], x["method"], x["k"]) for x in cases}) == len(cases)
    assert len(cases) == 48*data["info"]["unique"]
    pairs = defaultdict(dict)
    for x in cases:
        pairs[x["sha256"], x["level"], x["method"]][x["k"]] = x
        assert x["eliminated"]+x["candidates"] == 623
        assert 0 <= x["unrelatedEliminated"] <= min(x["eliminated"], x["unrelated"])
    for pair in pairs.values():
        assert pair[1]["candidates"] <= pair[3]["candidates"]
        assert not pair[1]["retained"] or pair[3]["retained"]
    # R09's unique subset provides an independent frozen check of taxon retrieval.
    with (OUT.parents[1]/"r09/private/taxonomy-cases.csv").open(encoding="utf8") as f:
        prior = {(x["sha256"], x["level"], x["method"]): x for x in csv.DictReader(f)
                 if "unique" in x["subsets"].split("|")}
    checked = 0
    for x in cases:
        old = prior.get((x["sha256"], x["level"][0].upper(), x["method"]))
        if old and old["target"] == x["id"]:
            assert old["winner"] == x["selected"].split("|")[0]
            assert (int(old["rank"]) <= x["k"]) == x["retrieved"]
            checked += 1
    changes = list(comparisons(eligible))
    report = dict(**data, verified=checked, overall=summarize(eligible),
                  byFamily=summarize(eligible, "family"), byGenus=summarize(eligible, "genus"),
                  ineligible=summarize(outside, "species"))
    for name in ["overall", "byFamily", "byGenus", "ineligible"]:
        if report[name]:
            save(name, report[name])
    save("cases", cases)
    save("adaptive-comparison", changes)
    save("failures", [x for x in eligible if not x["retained"]])
    (OUT/"summary.json").write_text(json.dumps(report, indent=2), encoding="utf8")
    print(len(cases), len(eligible), len(outside), checked)


if __name__ == "__main__":
    main()
