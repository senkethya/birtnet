"""R09 reports from existing Research workspace scores. No model or photograph access."""
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import median

OUT = Path(__file__).parent / "outputs/r09/private"
REASONS = ["familyFailure", "genusFailure", "excluded", "missingC", "discrimination", "unavailable"]
MODES = {"F": ("C", "F"), "G": ("D", "G"), "union": ("E", "H")}


def save(name, rows):
    with (OUT / (name + ".csv")).open("w", encoding="utf8", newline="") as f:
        writer = csv.DictWriter(f, rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def grouped(rows, key):
    result = defaultdict(list)
    for row in rows:
        result[row[key]].append(row)
    return result


def outcome(order, target):
    rank = next((i for i, (uid, _) in enumerate(order, 1) if uid == target), None)
    score = order[rank-1][1] if rank else None
    rival = next((s for uid, s in order if uid != target), None)
    winner, best = order[0] if order else (None, None)
    return dict(winner=winner, best=best, rank=rank, score=score,
                margin=score-rival if rank and rival is not None else None)


def classify(case):
    if case["rank"] == 1:
        return ""
    reasons = []
    if case["mode"] in ("F", "union") and case["familyRank"] != 1:
        reasons.append("familyFailure")
    if case["mode"] in ("G", "union") and case["genusRank"] != 1:
        reasons.append("genusFailure")
    if not case["retained"]:
        reasons.append("excluded")
    if case["scoring"] == "C" and not case["covered"]:
        reasons.append("missingC")
    if case["rank"]:
        reasons.append("discrimination")
    if not case["scored"] or not case["eligible"]:
        reasons.append("unavailable")
    assert reasons
    return "|".join(reasons)


def evaluate(q, scores, birds):
    uid = q["target"]
    bird = birds[uid] if uid else dict(name=None, genus=None, family="Alcedinidae", covered=False, eligible=False)
    meta = dict(origin=q["origin"], partition=q["group"], photo=q["photo"], sha256=q["sha256"],
                target=uid, species=bird["name"], genus=bird["genus"], family=bird["family"],
                covered=bird["covered"], eligible=bird["eligible"])
    taxonomy, safety, cases = [], [], []
    pools = {"full": {x for x, _ in scores["B"]}, "matched": {x for x, _ in scores["C"]}}
    assert pools["matched"] <= pools["full"]
    members = {level: defaultdict(set) for level in ("F", "G")}
    for x in pools["full"]:
        members["F"][birds[x]["family"]].add(x)
        members["G"][birds[x]["genus"]].add(x)

    def compare(method, mode, ids, letters, ranks):
        for population, pool in pools.items():
            candidates = ids & pool
            for config, scoring in zip(letters, "CB", strict=True):
                order = [pair for pair in scores[scoring] if pair[0] in candidates]
                row = dict(**meta, population=population, config=config, method=method, mode=mode,
                           scoring=scoring, **ranks, retained=uid in candidates, candidates=len(candidates),
                           coverage=len(candidates & pools["matched"]), scored=len(order), **outcome(order, uid))
                row["prediction"] = birds[row["winner"]]["name"] if order else None
                row["failure"] = classify(row)
                cases.append(row)

    if uid:
        compare("global", "all", pools["full"], "BA",
                dict(familyRank=None, genusRank=None, predictedFamily=None, predictedGenus=None))
    for method, lists in scores["taxonomy"].items():
        ranks, sets = {}, {}
        for level, name in (("F", "family"), ("G", "genus")):
            ranking = lists[level]
            result = outcome(ranking, bird[name])
            ranks[name+"Rank"] = result["rank"]
            ranks["predicted"+name.title()] = result["winner"]
            if not ranking or not bird[name]:
                continue
            taxonomy.append(dict(**meta, method=method, level=level, **result))
            for k in (1, 3):
                sets[level+str(k)] = set().union(*(members[level][x] for x, _ in ranking[:k]))
        if not uid:
            continue
        if "G1" in sets:
            sets["union"] = sets["F1"] | sets["G1"]
            assert sets["union"] == sets["F1"]
        for rule, ids in sets.items():
            safety.append(dict(**meta, method=method, rule=rule, candidates=len(ids),
                               coverage=len(ids & pools["matched"]), retained=uid in ids))
            if not rule.endswith("3"):
                mode = rule.removesuffix("1")
                compare(method, mode, ids, MODES[mode], ranks)
    global_hits = {(r["population"], r["scoring"]): r["rank"] == 1 for r in cases if r["mode"] == "all"}
    for r in cases:
        for key in "BC":
            r["delta"+key] = int(r["rank"] == 1) - global_hits[r["population"], key]
    assert len(cases) == (128 if uid else 0)
    return taxonomy, safety, cases


def mean(xs):
    return sum(xs)/len(xs) if xs else None


def accuracy(rows):
    n = len(rows)
    hits = [sum(bool(r["rank"] and r["rank"] <= k) for r in rows) for k in (1, 3, 5)]
    return dict(n=n, hits=hits[0], top1=hits[0]/n, top3=hits[1]/n, top5=hits[2]/n,
                mrr=mean([1/r["rank"] if r["rank"] else 0 for r in rows]),
                meanRank=mean([r["rank"] for r in rows if r["rank"]]),
                marginN=sum(r["margin"] is not None for r in rows),
                margin=mean([r["margin"] for r in rows if r["margin"] is not None]))


def retention(rows):
    counts = [r["candidates"] for r in rows]
    covered = sum(r["coverage"] for r in rows)
    return dict(retention=mean([r["retained"] for r in rows]), average=mean(counts), median=median(counts),
                coverage=covered/sum(counts) if sum(counts) else None, meanCovered=covered/len(rows),
                targetCovered=sum(r["covered"] for r in rows), empty=counts.count(0), single=counts.count(1),
                multi=sum(n > 1 for n in counts))


def species_stats(rows):
    reasons = Counter(f for r in rows for f in r["failure"].split("|") if f)
    multi = [r for r in rows if r["scored"] > 1 and r["rank"]]
    edits = {label+k: sum(r["delta"+k] == d for r in rows)
             for label, d in [("corrected", 1), ("lost", -1)] for k in "BC"}
    return dict(**accuracy(rows), **retention(rows), **edits,
                macro=mean([sum(r["rank"] == 1 for r in part)/len(part)
                            for part in grouped(rows, "target").values()]),
                singleHits=sum(r["rank"] == 1 and r["candidates"] == 1 for r in rows),
                multiHits=sum(r["rank"] == 1 and r["candidates"] > 1 for r in rows),
                noTargetScore=sum(not r["rank"] for r in rows),
                singleScoredHits=sum(r["rank"] == 1 and r["scored"] == 1 for r in rows),
                singleScored=sum(r["scored"] == 1 for r in rows),
                noPrediction=sum(not r["winner"] for r in rows),
                comparableMulti=len(multi), comparableHits=sum(r["rank"] == 1 for r in multi),
                **{reason: reasons[reason] for reason in REASONS})


def summarize(groups, keys, fn):
    for subset, rows in groups.items():
        chunks = defaultdict(list)
        for row in rows:
            chunks[tuple(row[k] for k in keys)].append(row)
        for values, part in chunks.items():
            yield dict(subset=subset, **dict(zip(keys, values)), **fn(part))


def main():
    data = json.loads((OUT/"scores.json").read_text(encoding="utf8"))
    queries = data["queries"]
    historical, current = queries[:223], queries[223:]
    former = {q["sha256"] for q in historical}
    current = [q for q in current if q["target"]]
    queries = historical + current
    index = {}
    for q in current:
        index.setdefault(q["sha256"], q)
    assert not any(q["conflict"] and q["basis"] != "owner" for q in queries)
    assert all(q["target"] and q["vector"] for q in current)
    groups = [defaultdict(list) for _ in range(3)]
    seen = set()
    combined = set(index)
    restored = {q["sha256"] for q in historical if not q["target"]}
    assert len(restored) == 15 and restored <= index.keys()
    for q in queries:
        h = q["sha256"]
        if q["origin"] == "historical":
            scopes = ["history", "history/"+q["group"]]
            if q["target"]:
                scopes.append("reconciled223")
            if h not in combined:
                scopes.append("combined")
                combined.add(h)
        else:
            scopes = []
            if (q["group"], h) not in seen:
                scopes.append("collection/"+q["group"])
                seen.add((q["group"], h))
            if index[h] is q:
                scopes.extend(["unique", "combined"])
                if h in restored:
                    assert data["catalogue"][q["target"]]["family"] == "Alcedinidae"
                    scopes.append("reconciled223")
                if h not in former:
                    scopes.append("new")
                if data["catalogue"][q["target"]]["family"] == "Paradoxornithidae":
                    scopes.append("Paradoxornithidae")
        if not scopes:
            continue
        results = evaluate(q, data["scores"][q["vector"]], data["catalogue"])
        if results[2] and results[2][0]["covered"]:
            scopes += [s+"/covered" for s in scopes if s in ("history", "unique", "new", "combined")]
        for block in results:
            for row in block:
                row["subsets"] = "|".join(scopes)
        for name in scopes:
            for dst, rows in zip(groups, results, strict=True):
                dst[name].extend(rows)
    tax, safety, cases = groups
    assert len(cases["unique"]) == len(index)*128
    assert len(cases["combined"]) == len(former | index.keys())*128
    assert len(cases["reconciled223"]) == 223*128
    # One row per partition record or unique hash within a collection.
    def records(group):
        return group["history"] + [r for k, part in group.items() if k.startswith("collection/") for r in part]

    all_cases = records(cases)
    save("cases", all_cases)
    save("failures", [r for r in all_cases if r["failure"]])
    save("corrections-regressions", [r for r in all_cases if r["deltaB"] or r["deltaC"]])
    save("taxonomy-cases", records(tax))
    taxonomy = list(summarize(tax, ["method", "level"], accuracy))
    save("taxonomy", taxonomy)
    for level, key in [("F", "family"), ("G", "genus")]:
        parts = {k: [r for r in part if r["level"] == level] for k, part in tax.items()}
        save("by"+key.title(), list(summarize(parts, ["method", key], accuracy)))
    retention_rows = list(summarize(safety, ["method", "rule"], lambda rs: dict(n=len(rs), **retention(rs))))
    save("candidate-retention", retention_rows)
    keys = ["population", "config", "method", "mode", "scoring"]
    summary = list(summarize(cases, keys, species_stats))
    save("summary", summary)
    save("bySpecies", list(summarize(cases, keys+["target", "species", "genus", "family"], species_stats)))
    report = dict(revisions=data["revisions"], species=summary, taxonomy=taxonomy, retention=retention_rows)
    (OUT/"summary.json").write_text(json.dumps(report, indent=2, allow_nan=False), encoding="utf8")
    print(len(all_cases), "species cases,", len(summary), "summaries")


if __name__ == "__main__":
    main()
