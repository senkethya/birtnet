"""V06.1 paired replay. Preserve the original taxonomy order, five-shot and P02 code."""
import csv
import sys
from statistics import mean

import numpy as np

from a01 import read, save
from a03 import enhance, stage
from a03_five import frozen as selection
from a04_global import rank, WEIGHTS
from a06_editor import MASTER, require, digest
from v05_controlled import frozen, vector
from v06_encode import OUT, mapping_digest

PIN = "1f9ad73232c965f0f5089c03b5b48a29b8f6aa6835e37b1a9b1cc3e604b629f3"


def combine(values, pool):
    centroid = np.mean(values, axis=0)
    if pool:
        length = np.linalg.norm(centroid)
        require(length > 1e-12, "Undefined pooled vector")
        return centroid / length
    return centroid


def representations(pack, base):
    vectors = {p: vector(v) for p, v in pack["vectors"].items()}
    variants = {"V02": {key: vector(v) for key, v in base.items()}}
    for key, row in pack["rows"].items():
        for method, prompts in row["prompts"].items():
            for pool in ([False, True] if method in ("C", "D") else [False]):
                label = method + (("-pool" if pool else "-mean") if method in ("C", "D") else "")
                variants.setdefault(label, {})[key] = combine([vectors[p] for p in prompts], pool)
    require(len(variants) == 7 and all(v.keys() == base.keys() for v in variants.values()), "Coverage mismatch")
    return variants, vectors


def metrics(order, target, family):
    return dict(first=order[0], rank=order.index(target) + 1, top=order[:5],
                family=family[order[0]] == family[target])


def compare(case, image, tax, refs, variants, vectors, family):
    target = case["target"]
    order = sorted(tax, key=tax.get, reverse=True)
    head = order[:20]
    photos = {k: float((matrix @ image).max()) for k, matrix in refs.items()}
    first = {}
    second = {"BioCLIP": metrics(order, target, family)}
    five = enhance(order[:10], tax, photos, .75)["final"]
    second["Five"] = metrics(five + order[10:], target, family)
    scores = {}
    for label, table in variants.items():
        traits = scores[label] = {k: float(v @ image) for k, v in table.items()}
        if target in traits:
            ranked = sorted(traits, key=lambda k: (-traits[k], k))
            rival = next(k for k in ranked if k != target)
            first[label] = dict(**metrics(ranked, target, family), correct=traits[target], competitor=rival,
                                margin=traits[target] - traits[rival])
        fixed = enhance(head, tax, traits, .5)["final"]
        second["Fixed-" + label] = metrics(fixed + order[20:], target, family)
        final, combined = rank(head, tax, traits, photos, "P02", WEIGHTS["W02"])
        second["P02-" + label] = dict(**metrics(final + order[20:], target, family), combined=combined)
    for group, control in [(first, "V02"), (second, "BioCLIP")]:
        for key, result in group.items():
            base = "P02-V02" if key.startswith("P02-") else "Fixed-V02" if key.startswith("Fixed-") else control
            result["change"] = int(result["rank"] == 1) - int(group[base]["rank"] == 1)
            result["vsBaseline"] = int(result["rank"] == 1) - int(group[control]["rank"] == 1)
    return dict(index=case["index"], role=case["role"], target=target, sha256=case["sha256"],
                first=first, second=second, traits=scores, photos=photos, taxonomy={k: tax[k] for k in head},
                prompts={p: float(v @ image) for p, v in vectors.items()})


def summarize(cases, stage_name):
    stats = {}
    for label in cases[0][stage_name]:
        rows = [c[stage_name][label] for c in cases]
        stats[label] = dict(hits=[sum(r["rank"] <= k for r in rows) for k in (1, 3, 5)],
                            family=sum(r["family"] for r in rows), cross=sum(not r["family"] for r in rows),
                            margin=mean(r["margin"] for r in rows) if stage_name == "first" else None,
                            fixed=[c["index"] for c, r in zip(cases, rows) if r["change"] == 1],
                            lost=[c["index"] for c, r in zip(cases, rows) if r["change"] == -1])
    return stats


def write_changes(out, populations, names):
    with (out / "changes.csv").open("x", encoding="utf8", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(["population", "index", "sha256", "expected", "stage", "method", "winner",
                         "rank", "familyCorrect", "vsMatchedControl", "vsStageBaseline"])
        for group, rows in populations.items():
            for row in rows:
                for stage_name in ("first", "second"):
                    for label, item in row[stage_name].items():
                        writer.writerow([group, row["index"], row["sha256"], names[row["target"]], stage_name,
                                         label, names[item["first"]], item["rank"], item["family"],
                                         item["change"], item["vsBaseline"]])


def run(name, trial, *, root=OUT, checksum=PIN, dataset=None, make_variants=representations):
    require(all(s.replace("-", "").isalnum() for s in (name, trial)), "Choose valid names")
    file = root / name / "v06.json"
    out = file.parent / trial
    require(not out.exists() and digest(file) == checksum, "Check bundle or choose a new replay name")
    pack, data = read(file), frozen("inputs")
    require(pack["dataset"] == (dataset or mapping_digest()), "Changed mapping")
    variants, vectors = make_variants(pack, data["baseline"])
    ids, _, records, images, matrix, _ = stage.inputs()
    lookup = {r["sha256"]: i for i, r in enumerate(records)}
    refs = {k: np.stack([images[lookup[p["sha256"]]] for p in g["photos"]])
            for k, g in selection()["references"].items()}
    reference_hashes = {p["sha256"] for g in selection()["references"].values() for p in g["photos"]}
    master = read(MASTER)
    genera = {g["id"]: g["familyId"] for g in master["genera"]}
    family = {r["id"]: genera[r["genusId"]] for r in master["species"]}
    require(len(ids) == 623 and set(data["baseline"]) <= set(ids) and len(reference_hashes) == 30 and
            len({c["sha256"] for c in data["cases"]}) == 190, "Unexpected population")
    populations = {}
    for case in data["cases"]:
        h = case["sha256"]
        i = lookup[h]
        require(records[i]["expected_id"] == case["target"] and
                (case["role"] == "reference") == (h in reference_hashes), "Wrong identity or overlap")
        row = compare(case, images[i], dict(zip(ids, matrix[i].tolist())), refs, variants, vectors, family)
        require(row["second"]["BioCLIP"]["rank"] == records[i]["correct_rank"], "Taxonomy drift")
        group = case["role"] if row["first"] else "uncovered"
        populations.setdefault(group, []).append(row)
    require({k: len(v) for k, v in populations.items()} ==
            dict(held=49, control=11, uncovered=100, reference=30), "Split drift")
    prior = {r["index"]: r for r in frozen("results")["results"] if r["role"] == "held"}
    for row in populations["held"]:
        old = prior[row["index"]]["methods"]["V02"]
        require(row["sha256"] == prior[row["index"]]["sha256"] and
                all(abs(row["traits"]["V02"][r["id"]] - r["combined"]) < 1e-7 for r in old), "V02 drift")
    report = {k: {s: summarize(rows, s) for s in ("first", "second")} for k, rows in populations.items()}
    out.mkdir()
    save(out / "cases.json", populations)
    save(out / "summary.json", report)
    write_changes(out, populations, {s["id"]: s["englishName"] for s in master["species"]})
    for group, summary in report.items():
        for stage_name, methods in summary.items():
            print(group, stage_name, {k: v["hits"][0] for k, v in methods.items()})


if __name__ == "__main__":
    run(*sys.argv[1:])
