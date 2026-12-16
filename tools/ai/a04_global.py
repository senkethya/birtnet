"""AI-A04.2: paired shortlist policies on two disjoint frozen populations."""
import hashlib
import sys
from collections import Counter
from statistics import mean

import numpy as np

from a03 import PREVIOUS, stage
from a03_five import frozen
from a03_split import OUTPUTS, digest
from a04 import JOINT, hybrid
from a01 import read, save

OUT = OUTPUTS / "ai-a04-2"
WEIGHTS = dict(zip(("W01", "W02", "W03", "W04", "W05"),
                   (JOINT[0], JOINT[3], JOINT[4], JOINT[2], JOINT[1])))
POPULATIONS = {"A": "cb81db23dd151c7d2cac3cd51df8c34c96b03766004ee43d51c241ccac2293bb",
               "B": "d6f033a5ad99c20af24163d033d6da34082ab83ac699b9430cd085e709817e57"}


def configurations():
    for policy in ("P01", "P02", "P03"):
        for label, weights in WEIGHTS.items():
            yield policy + "-" + label, policy, weights
    for level in (25, 50, 75):
        yield f"P04-{level}", "P04", (1, level / 100, level / 100)


def score(b, c, r, policy, weights, centers):
    wb, wc, wr = weights
    if policy == "P04":
        return b + sum(w * (v - m) for w, v, m in zip((wc, wr), (c, r), centers)
                       if v is not None and m is not None)
    if policy == "P02" and c is None and r is None:
        return b
    terms = [(w, v) for w, v in zip(weights, (b, c, r)) if v is not None]
    if policy == "P03":
        return sum((100 * w) * v for w, v in terms)
    available = sum(w for w, _ in terms)
    return sum(w * v for w, v in terms) / available if available else b


def rank(initial, tax, traits, refs, policy, weights):
    if policy == "P01":
        control = hybrid(initial, tax, traits, refs, dict(order="H03", weights=weights))
        return control["final"], control["combined"]
    centers = [mean(v.values()) if len(v) >= 2 else None for v in (traits, refs)]
    scores = {k: score(tax[k], traits.get(k), refs.get(k), policy, weights, centers) for k in initial}
    return sorted(initial, key=scores.get, reverse=True), scores


def measure(initial, final, covered, target, original_rank):
    # Count each covered candidate once if it passes a net number of uncovered slots.
    old = [k for k in initial if k not in covered]
    promoted = [k for i, k in enumerate(final) if k in covered and
                sum(initial.index(u) < initial.index(k) for u in old) > sum(final.index(u) < i for u in old)]
    displaced = [k for k in old if final.index(k) > initial.index(k)]
    after = final.index(target) + 1 if target in initial else original_rank
    return dict(after=after, promoted=promoted, displaced=displaced,
                falseWinner=final[0] != target and final[0] in promoted)


def summary(cases, label):
    rows = [c["results"][label] for c in cases]
    counts = Counter(r["after"] for r in rows)
    stats = dict(n=len(rows), top1=counts[1], top3=sum(counts[i] for i in range(1, 4)),
                 top5=sum(counts[i] for i in range(1, 6)), mrr=mean(1/r["after"] for r in rows),
                 promoted=sum(len(r["promoted"]) for r in rows),
                 wrong=sum(k != c["target"] for c, r in zip(cases, rows) for k in r["promoted"]),
                 falseWins=sum(r["falseWinner"] for r in rows))
    if label != "baseline":
        size, policy, preset = label.split("-")
        fixed = size + "-P01-" + ("W02" if policy == "P04" else preset)
        stats["absent"] = sum(c["rank"] > int(size) for c in cases)
        for prefix, base in (("base", "baseline"), ("fixed", fixed)):
            for change, before in (("Gain", False), ("Loss", True)):
                stats[prefix + change] = [c["index"] for c, r in zip(cases, rows)
                    if (c["results"][base]["after"] == 1) == before and (r["after"] == 1) != before]
    return stats


def inputs():
    ids, names, records, images, matrix, _ = stage.inputs()
    selection = frozen()
    index = {r["sha256"]: i for i, r in enumerate(records)}
    covered = selection["references"]
    groups = {"A": selection["queries"],
              "B": [r["sha256"] for r in records if r["expected_id"] not in covered]}
    original = {p["sha256"]: p["id"] for p in read(OUTPUTS / "ai-a01/manifest.json")
                if p["split"] == "evaluation" and p["id"] in ids}
    if original != {h: records[index[h]]["expected_id"] for h in groups["B"]}:
        raise ValueError("Non-target labels changed")
    for group, hashes in groups.items():
        if hashlib.sha256("".join(sorted(hashes)).encode()).hexdigest() != POPULATIONS[group]:
            raise ValueError("Population mismatch")
    refs = {k: np.stack([images[index[p["sha256"]]] for p in g["photos"]]) for k, g in covered.items()}
    used = {p["sha256"] for g in covered.values() for p in g["photos"]}
    if (len(covered) != 6 or len(used) != 30 or len(used.union(*groups.values())) != 190
            or len(ids) != 623 or len(index) != len(records)):
        raise ValueError("Invalid separation or candidates")
    path = PREVIOUS / "V02.npz"
    if digest(path) != "9c4539b48b5d61b894d6547cdb61fd05fe6b21d83b44886f21ceebd7612d2b85":
        raise ValueError("Changed characteristic evidence")
    with np.load(path) as cache:
        traits = {k: cache[k][0].astype(float) for k in covered}
    old = read(OUTPUTS / "ai-a04-1/run-1/cases.json")["cases"]
    populations = {}
    for group, hashes in groups.items():
        cases = []
        for number, h in enumerate(hashes):
            i = index[h]
            record = records[i]
            tax = dict(zip(ids, matrix[i].tolist()))
            order = sorted(ids, key=tax.get, reverse=True)
            target = record["expected_id"]
            position = order.index(target) + 1
            if position != record["correct_rank"] or order[:5] != [p["id"] for p in record["top_five"]]:
                raise ValueError("Taxonomy mismatch")
            c = {k: float(images[i] @ traits[k]) for k in covered}
            r = {k: max(float(images[i] @ v) for v in refs[k]) for k in covered}
            if group == "A":
                prior = old[number]
                if (prior["sha256"], prior["expected"], prior["order"], prior["characteristic"],
                        prior["reference"]) != (h, target, order, c, r):
                    raise ValueError("Frozen target evidence changed")
            cases.append(dict(index=old[number]["index"] if group == "A" else number,
                              sha256=h, target=target, rank=position, order=order,
                              taxonomy=tax, characteristic=c, reference=r))
        populations[group] = cases
    return populations, names, old


def run(name):
    out = OUT / name
    if not name.replace("-", "").isalnum() or out.exists():
        raise ValueError("Use a fresh name")
    populations, names, old = inputs()
    report = {}
    for group, cases in populations.items():
        for number, case in enumerate(cases):
            target = case["target"]
            results = {"baseline": dict(after=case["rank"], promoted=[], displaced=[], falseWinner=False)}
            for size in (10, 20):
                initial = case["order"][:size]
                c, r = [{k: case[field][k] for k in initial if k in case[field]}
                        for field in ("characteristic", "reference")]
                for label, policy, weights in configurations():
                    final, scores = rank(initial, case["taxonomy"], c, r, policy, weights)
                    if group == "A" and size == 10 and policy == "P01":
                        saved = old[number]["results"][("J01", "J04", "J05", "J03", "J02")[int(label[-1])-1]]
                        if final != saved["final"] or scores != saved["combined"]:
                            raise ValueError("Fixed-position replay mismatch")
                    results[f"{size}-{label}"] = dict(final=final, scores=scores,
                        **measure(initial, final, c.keys() | r.keys(), target, case["rank"]))
            case["results"] = results
        subsets = {"all": cases}
        for case in cases:
            subsets.setdefault(names[case["target"]], []).append(case)
        report[group] = {k: {label: summary(rows, label) for label in rows[0]["results"]}
                         for k, rows in subsets.items()}
    out.mkdir(parents=True)
    save(out / "summary.json", report)
    save(out / "cases.json", dict(names=names, configs=list(configurations()), populations=populations))
    print(out, digest(out / "cases.json"))


if __name__ == "__main__":
    run(sys.argv[1])
