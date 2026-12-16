"""AI-A03.2. Freeze additions before replaying the AI-A03.1 holdout."""
import json
import sys
from statistics import mean

import numpy as np

from a03_split import INVENTORY, OUTPUTS, ROOT, SPLIT, digest

OUT = OUTPUTS / "ai-a03-2"
MANIFEST = OUT / "references.json"
# Original first. Pinned zero-based AI-A03.1 review sheet indices.
CHOICES = {
    (7, 6, 9): "Downward bill and more frontal view, same perch burst.",
    (13, 10, 14): "Wider scene and shaded profile, limited variation in one branch series.",
    (34, 29, 35): "Spread wings and shaded rear view, screenshot origins uncertain.",
    (43, 44, 47): "Low distant posture and frontal perch, same camera series.",
    (63, 60, 64): "Brown ground view and contrasting green view in shade, screenshots.",
    (82, 77, 79): "Frontal stance and partly obscured profile, possibly same site.",
}


def freeze():
    split = digest(SPLIT)
    if split != "38deb42758e34c71c26a6220aac94ace76408bcebb66af7f040213755622c82a":
        raise ValueError("Changed one-shot split")
    photos = json.loads(SPLIT.read_bytes())
    refs = {}
    for indices, reason in CHOICES.items():
        group = [photos[i] for i in indices]
        key = group[0]["id"]
        if ([p["role"] for p in group] != ["reference", "reserve", "reserve"]
                or len(set(indices)) != 3 or any(p["id"] != key for p in group)):
            raise ValueError("Invalid reference pool")
        refs[key] = dict(reason=reason, photos=group)
    queries = [p["sha256"] for p in photos if p["role"] == "evaluation"]
    if len(refs) != 6 or len(queries) != 49 or len({p["sha256"] for p in photos}) != 84:
        raise ValueError("Split counts or uniqueness failed")
    data = json.dumps(dict(split=split, references=refs, queries=queries), indent=2).encode()
    OUT.mkdir(exist_ok=True)
    if not MANIFEST.exists():
        MANIFEST.write_bytes(data)
    if data != MANIFEST.read_bytes():
        raise ValueError("Refusing to replace frozen selections")
    print(digest(MANIFEST))

SELECTION = "82361f85e3ea363045d62628f221ce8bee260b18b3720ae5bf216ddc926f5520"
METHODS = ("prototype", "maximum", "mean")


def frozen():
    if digest(MANIFEST) != SELECTION:
        raise ValueError("Unexpected selection. Run a03_three.py freeze first.")
    return json.loads(MANIFEST.read_bytes())


def aggregate(query, refs):
    centroid = refs.mean(axis=0)
    norm = np.linalg.norm(centroid)
    if not norm > 1e-12:
        raise ValueError("Undefined normalized prototype")
    individual = [float(query @ v) for v in refs]
    return dict(individual=individual, prototype=float(query @ (centroid / norm)),
                maximum=max(individual), mean=mean(individual))


def summary(cases, names, key, comparison):
    from a02_rerank import summarize
    rows = [dict(k=10, expected=c["expected"], rank=c["rank"], initial=c["initial"],
                 traits=c["evidence"]["reference"], **c["results"][key]) for c in cases]
    stats = summarize(rows, names)
    stats["mrr"] = mean(1 / r["after"] for r in rows)
    comparisons = {"base": "baseline", "one": comparison}
    if key.startswith("five-"):
        comparisons["three"] = key.removeprefix("five-")
    for label, base in comparisons.items():
        for change, before in (("fixed", False), ("lost", True)):
            stats[label + "_" + change] = [c["photo"]["index"] for c in cases
                if (c["results"][base]["after"] == 1) == before
                and (c["results"][key]["after"] == 1) != before]
    return stats


def replay():
    from a03 import CONFIGS, evaluate, stage
    from a01 import read
    selection = frozen()
    data = evaluate()
    cases = data["cases"]
    # Saved JSON stores the old configuration tuples as arrays.
    replay = {**data, "configs": {k: list(v) for k, v in CONFIGS.items()}}
    if (replay != read(ROOT / "run-1/cases.json")
            or [c["photo"]["sha256"] for c in cases] != selection["queries"]):
        raise ValueError("AI-A03.1 replay or query identities changed")
    configs = {label: (method, weight, label) for label, (method, weight) in CONFIGS.items()}
    for method in METHODS:
        for i, weight in enumerate(stage.WEIGHTS[1:], 1):
            configs[f"{method}-{int(weight*100)}"] = (method, weight, f"E0{i}")
    score_set(cases, selection, configs, "three")
    return data, configs


def score_set(cases, selection, configs, shot):
    from a03 import enhance
    count = {"three": 3, "five": 5}[shot]
    with np.load(INVENTORY / "images.npz") as cache:
        vectors = {}
        for key, group in selection["references"].items():
            refs = np.stack([cache[p["sha256"]] for p in group["photos"]]).astype(float)
            if refs.shape != (count, 768) or not np.all(abs(np.linalg.norm(refs, axis=1) - 1) < 1e-5):
                raise ValueError("Invalid reference embeddings")
            vectors[key] = refs
        for c in cases:
            q = cache[c["photo"]["sha256"]].astype(float)
            scores = {}
            for key, refs in vectors.items():
                scores[key] = aggregate(q, refs)
                if abs(scores[key]["individual"][0] - c["diagnostic"][key]) > 1e-12:
                    raise ValueError("One-shot mismatch")
            c[shot] = scores
            for label, (method, weight, _) in configs.items():
                if method not in METHODS:
                    continue
                evidence = {k: scores[k][method] for k in c["initial"] if k in scores}
                result = enhance(c["initial"], c["taxonomy"], evidence, weight)
                result["after"] = result["final"].index(c["expected"]) + 1 if c["rank"] <= 10 else c["rank"]
                c["results"][label] = result


def write_results(out, data, configs, selection_id, shots=("three",)):
    from a01 import save
    cases = data["cases"]
    groups = {"all": cases}
    for key in data["references"]:
        groups[data["names"][key]] = [c for c in cases if c["expected"] == key]
    report = {}
    for group, subset in groups.items():
        metrics = {k: summary(subset, data["names"], k, comp) for k, (_, _, comp) in configs.items()}
        for shot in shots:
            for method in METHODS:
                correct = mean(c[shot][c["expected"]][method] for c in subset)
                rival = mean(max(v[method] for k, v in c[shot].items() if k != c["expected"]) for c in subset)
                key = method if shot == "three" else "five-" + method
                metrics[key] = [correct, rival, correct - rival]
        report[group] = metrics
    out.mkdir()
    save(out / "summary.json", report)
    save(out / "cases.json", dict(selection=selection_id, configs=configs, cases=cases))
    print(out, digest(out / "cases.json"))


def run(name):
    out = OUT / name
    if not name.replace("-", "").isalnum() or out.exists():
        raise ValueError("Use a fresh run name")
    data, configs = replay()
    write_results(out, data, configs, SELECTION)


if __name__ == "__main__":
    if sys.argv[1] == "freeze":
        freeze()
    else:
        run(sys.argv[1])
