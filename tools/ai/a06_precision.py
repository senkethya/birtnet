"""Paired AI-A06.1 replay. Change only characteristic vectors."""
import sys
from statistics import mean

import numpy as np

from a01 import read, save
from a03 import PREVIOUS, stage
from a03_split import OUTPUTS, digest
from a04_cascade import SOURCE, PIN, cascade
from a04_global import WEIGHTS, rank
from a03_ui import encode
from a06_encode import BASE, ROOT, REVIEW, INPUT
from species_embeddings import require


def evaluate(case, traits):
    order, tax, target = case["order"], case["taxonomy"], case["target"]
    covered = [i for i in order if i in traits]
    independent = sorted(covered, key=traits.get, reverse=True)
    rival = next(i for i in independent if i != target)
    correct = traits.get(target)
    results = {}

    def record(method, head, tail=False):
        position = head.index(target) + 1 if target in head else case["rank"] if tail else None
        results[method] = dict(head=head, rank=position)

    record("C", independent)
    for percent in (25, 50, 75, 100):
        record(str(percent), stage.rerank(order[:10], tax, traits, percent / 100), True)
    final, scores = rank(order[:20], tax, traits, case["reference"], "P02", WEIGHTS["W02"])
    record("P02", final, True)
    path = cascade(dict(case, characteristic=traits), "C03", (20, 5, 2))
    record("C03", path["third"]["kept"])
    return dict(traits=traits, correct=correct, competitor=rival, strongest=traits[rival],
                margin=correct - traits[rival] if correct is not None else None,
                results=results, globalScores=scores, stages=path)


def summarize(rows):
    summary = {}
    for version in ("original", "refined"):
        cases = [r[version] for r in rows]
        stats = {}
        for field in ("correct", "strongest", "margin"):
            values = [c[field] for c in cases if c[field] is not None]
            stats[field] = mean(values) if values else None
        for method in cases[0]["results"]:
            if method == "C" and stats["correct"] is None:
                continue
            ranks = [c["results"][method]["rank"] for c in cases]
            hits = [sum(r is not None and r <= k for r in ranks) for k in ((1, 2) if method == "C03" else (1, 3, 5))]
            stats[method] = dict(hits=hits, mrr=mean(1/r if r else 0 for r in ranks))
            if version == "refined":
                prior = [row["original"]["results"][method]["rank"] for row in rows]
                for key, before in (("gain", False), ("loss", True)):
                    stats[method][key] = [row["index"] for row, old, new in zip(rows, prior, ranks)
                                          if (old == 1) == before and (new == 1) != before]
                stats[method]["rankChanges"] = sum(a != b for a, b in zip(prior, ranks))
        summary[version] = stats
    return dict(n=len(rows), **summary)


def run(name, replay):
    folder = ROOT / name
    out = folder / replay
    require(all(x.replace("-", "").isalnum() for x in (name, replay)) and not out.exists(), "Fresh replay required")
    require(digest(SOURCE) == PIN and digest(REVIEW) == INPUT and
            digest(folder / "V02.npz") == "2f691108df8d3117390c055fecc4431665645ec3f8947ba3d96a75ac7be66196",
            "Frozen input mismatch")
    frozen = read(SOURCE)
    prior = read(OUTPUTS / "ai-a04-3/run-2/cases.json")["populations"]
    controls = {(r["sha256"], r["weight"]): r for r in read(PREVIOUS / "cases.json")["cases"]
                if r["version"] == "V02"}
    _, names, records, images, _, _ = stage.inputs()
    cached = {r["sha256"]: image for r, image in zip(records, images, strict=True)}
    with np.load(BASE) as data, np.load(folder / "V02.npz") as update:
        original, refined = dict(data), dict(update)
    changed = {k for k in original if original[k].tobytes() != refined[k].tobytes()}
    require(changed == {e["id"] for e in read(REVIEW)} and original.keys() == refined.keys(), "Unexpected changes")
    populations, report = {}, {}
    for group, cases in frozen["populations"].items():
        rows = populations[group] = []
        for case, control in zip(cases, prior[group], strict=True):
            h = case["sha256"]
            base = evaluate(case, case["characteristic"])
            require(h == control["sha256"] and base["stages"]["third"] == control["results"]["C03-F04"]["third"]
                    and base["results"]["P02"]["head"] == case["results"]["20-P02-W02"]["final"], "Hybrid drift")
            for pct in (25, 50, 75):
                require(base["results"][str(pct)]["head"] == controls[h, pct/100]["final"], "V02 drift")
            for k in original:
                require(abs(float(cached[h] @ original[k][0]) - base["traits"][k]) < 1e-12, "V02 cosine drift")
            traits = {k: float(cached[h] @ refined[k][0]) for k in original}
            result = evaluate(case, traits)
            require(result["stages"]["second"] == base["stages"]["second"], "Images-first stage drift")
            rows.append(dict(index=case["index"], sha256=h, target=case["target"], original=base, refined=result))
        subsets = {"all": rows}
        for row in rows:
            subsets.setdefault(names[row["target"]], []).append(row)
        report[group] = {key: summarize(subset) for key, subset in subsets.items()}
    (out / "private").mkdir(parents=True)
    save(out / "private/queries.json", {r["sha256"]: encode(cached[r["sha256"]])
                                       for rows in populations.values() for r in rows})
    save(out / "summary.json", report)
    save(out / "cases.json", dict(source=PIN, review=INPUT, populations=populations))
    print(out, digest(out / "cases.json"))


if __name__ == "__main__":
    run(*sys.argv[1:])
