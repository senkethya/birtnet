"""AI-A03.1. Replay the frozen split from local vectors only."""
import sys
from statistics import mean

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import a02_rerank as stage
from a01 import read, save
from a03_split import OUTPUTS, ROOT, SPLIT, digest
from species_embeddings import require

SPLIT_ID = "38deb42758e34c71c26a6220aac94ace76408bcebb66af7f040213755622c82a"
PREVIOUS = OUTPUTS / "ai-a02-5/run-1"
CONFIGS = {"baseline": ("taxonomy", 0), "V02": ("characteristic", .5),
           **{f"E0{i}": ("reference", w) for i, w in enumerate(stage.WEIGHTS[1:], 1)}}


def partition(rows, keys):
    refs = {r["id"]: r for r in rows if r["role"] == "reference"}
    queries = [r for r in rows if r["role"] == "evaluation"]
    require(len({r["sha256"] for r in rows}) == len(rows), "Duplicate photo")
    require(set(refs) == {r["id"] for r in queries} == set(keys)
            and len(refs) == sum(r["role"] == "reference" for r in rows), "Invalid coverage")
    return refs, queries


def similarities(query, vectors):
    return {key: float(query @ v) for key, v in vectors.items()}


def enhance(initial, taxonomy, evidence, weight):
    combined = {k: (1 - weight) * taxonomy[k] + weight * evidence[k] if k in evidence
                else taxonomy[k] for k in initial}
    final = stage.rerank(initial, taxonomy, evidence, weight)
    require(set(final) == set(initial) and all(k in evidence or final[i] == k
            for i, k in enumerate(initial)), "Shortlist or uncovered position changed")
    return dict(combined=combined, final=final)


def evaluate():
    require(digest(SPLIT) == SPLIT_ID, "Run a03_split.py and verify the frozen split")
    ids, names, records, images, scores, pooled = stage.inputs()
    refs, queries = partition(read(SPLIT), pooled)
    index = {r["sha256"]: i for i, r in enumerate(records)}
    require(len(set(ids)) == 623 and images.shape == (195, 768)
            and np.all(np.abs(np.linalg.norm(images, axis=1) - 1) < 1e-5), "Unexpected cache")
    for r in [*refs.values(), *queries]:
        require(records[index[r["sha256"]]]["expected_id"] == r["id"], "Wrong image UUID")
    vectors = {k: images[index[r["sha256"]]] for k, r in refs.items()}
    path = PREVIOUS / "V02.npz"
    require(digest(path) == "9c4539b48b5d61b894d6547cdb61fd05fe6b21d83b44886f21ceebd7612d2b85",
            "V02 cache changed")
    with np.load(path) as cache:
        traits = {k: cache[k][0].astype(np.float64) for k in refs}
    prior = {r["sha256"]: r for r in read(PREVIOUS / "cases.json")["cases"]
             if r["version"] == "V02" and r["weight"] == .5}
    cases = []
    for photo in queries:
        key, target = photo["sha256"], photo["id"]
        i = index[key]
        control = records[i]
        taxonomy = dict(zip(ids, scores[i].tolist()))
        order = sorted(ids, key=taxonomy.get, reverse=True)
        rank = order.index(target) + 1
        initial = order[:10]
        require(rank == control["correct_rank"] and abs(taxonomy[target] - control["correct_score"]) < 1e-12
                and order[:5] == [p["id"] for p in control["top_five"]]
                and all(abs(taxonomy[p["id"]] - p["cosine"]) < 1e-12 for p in control["top_five"]),
                "Taxonomy replay mismatch")
        # All six for separation diagnostics only. Ranking sees only retrieved UUIDs.
        diagnostic = similarities(images[i], vectors)
        covered = [k for k in initial if k in refs]
        evidence = {"taxonomy": {}, "reference": {k: diagnostic[k] for k in covered},
                    "characteristic": similarities(images[i], {k: traits[k] for k in covered})}
        results = {}
        for config, (layer, weight) in CONFIGS.items():
            result = enhance(initial, taxonomy, evidence[layer], weight)
            result["after"] = result["final"].index(target) + 1 if rank <= 10 else rank
            results[config] = result
        old = prior[key]
        require(old["initial"] == initial and old["final"] == results["V02"]["final"]
                and old["expected"] == target and old["traits"].keys() == set(covered)
                and all(abs(old["traits"][k] - evidence["characteristic"][k]) < 1e-7 for k in covered),
                "V02 replay mismatch")
        rival = max(v for k, v in diagnostic.items() if k != target)
        cases.append(dict(photo=photo, expected=target, rank=rank, order=order, taxonomy=taxonomy,
                          initial=initial, evidence=evidence, results=results, diagnostic=diagnostic,
                          correct=diagnostic[target], rival=rival, gap=diagnostic[target] - rival))
    return dict(split=SPLIT_ID, references=refs, names=names, configs=CONFIGS, cases=cases)


def summarize(data):
    groups = {"all": data["cases"]}
    for key, ref in data["references"].items():
        groups[ref["english"]] = [c for c in data["cases"] if c["expected"] == key]
    summary = {}
    for name, cases in groups.items():
        metrics = {k: mean(c[k] for c in cases) for k in ("correct", "rival", "gap")}
        metrics["retrieval"] = [sum(c["rank"] <= k for c in cases) for k in stage.SIZES]
        for config in CONFIGS:
            rows = [dict(k=10, expected=c["expected"], rank=c["rank"], initial=c["initial"],
                         traits=c["evidence"]["reference"], **c["results"][config]) for c in cases]
            metrics[config] = dict(mrr=mean(1 / r["after"] for r in rows),
                                   **stage.summarize(rows, data["names"]))
        summary[name] = metrics
    return summary


def run(name):
    require(name.replace("-", "").isalnum(), "Choose a fresh run name")
    out = ROOT / name
    require(not out.exists(), "Run already exists")
    data = evaluate()
    summary = summarize(data)
    out.mkdir()
    for file, result in (("cases.json", data), ("summary.json", summary)):
        save(out / file, result)
        print(file, digest(out / file))


if __name__ == "__main__":
    run(sys.argv[1])
