"""V05.2 paired replay from immutable local vectors. No encoder or photo access."""
import base64
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
from statistics import mean

import numpy as np

ROOT = Path(__file__).resolve().parent / "outputs"
PINS = {
    "inputs": "190a0a320aa607f80740c30e195a79b50c9097ba85b7d4d73b4145f8c41d7f3f",
    "results": "37116db477c1e20d45a418d8862e3dac2ad357fba1e0505c15e01a7f892df63f",
    "v05": "28b9a126d462f8fc274014fdef1f81b8112cc38042c80053cca6a0f61cf301aa",
}


def frozen(name):
    raw = (ROOT / "v05/run-2" / (name + ".json")).read_bytes()
    if hashlib.sha256(raw).hexdigest() != PINS[name]:
        raise ValueError("Changed V05 input: " + name)
    return json.loads(raw)


def vector(encoded):
    v = np.frombuffer(base64.b64decode(encoded, validate=True), "<f4").astype(float)
    if v.shape != (768,) or not np.isclose(np.linalg.norm(v), 1):
        raise ValueError("Invalid embedding")
    return v


def groups(rows, field):
    return {row[field] for row in rows if row[field] is not None}


def branches(rows, field, mode, shared, vectors):
    """A single coherent appearance must supply every group used for B."""
    for label in dict.fromkeys(row["appearance"] for row in rows):
        if mode == "A" and label != "general":
            continue
        inherit = mode == "C" or label != "juvenile"
        items = [r for r in rows if r["appearance"] == label or (inherit and r["appearance"] == "general")]
        available = groups(items, field)
        keys = shared if mode == "B" else available
        if not keys or not keys <= available:
            continue
        members = {k: [vectors[r["text"]] for r in items if r[field] == k] for k in sorted(keys)}
        # Linearity: x dot mean(v) equals mean(x dot v). Change only final normalization.
        centroid = np.mean([np.mean(v, axis=0) for v in members.values()], axis=0)
        length = float(np.linalg.norm(centroid))
        if not length > 0:
            raise ValueError("Undefined pooled direction")
        yield label, centroid, dict(groups=sorted(keys), phrases=sum(map(len, members.values())), norm=length)


def compare(rows, field, mode, vectors, images):
    coverage = [groups(r, field) for r in rows.values()]
    shared = set.intersection(*coverage)
    info = dict(shared=sorted(shared), coverage=Counter(k for keys in coverage for k in sorted(keys)), branches={})
    methods = {"mean": {}, "pool": {}}
    for key, attributes in rows.items():
        scores = {}
        info["branches"][key] = metadata = {}
        for label, centroid, details in branches(attributes, field, mode, shared, vectors):
            metadata[label] = details
            scores[label] = images @ centroid
        if not scores:
            continue
        for method, values in methods.items():
            by_label = {label: s if method == "mean" else s / metadata[label]["norm"]
                        for label, s in scores.items()}
            values[key] = [max(((float(s[i]), label) for label, s in by_label.items()), key=lambda x: x[0])
                           for i in range(len(images))]
    info["missing"] = sorted(rows.keys() - methods["mean"].keys())
    return info, {} if info["missing"] else methods


def evaluate(values, cases, families):
    output = []
    for i, case in enumerate(cases):
        target = case["target"]
        order = sorted(values, key=lambda k: (-values[k][i][0], k))
        winner = order[0]
        rival = order[1] if winner == target else winner
        score, appearance = values[winner][i]
        output.append(dict(index=case["index"], target=target, order=order, rank=order.index(target) + 1,
                           scores=[values[k][i][0] for k in order], appearance=appearance,
                           family=families[winner] == families[target], lead=score - values[order[1]][i][0],
                           margin=values[target][i][0] - values[rival][i][0]))
    return output


def verify(actual, previous, method):
    for row in actual:
        old = previous[row["index"]]["methods"][method]
        if ([s["id"] for s in old] != row["order"] or
                not np.allclose(row["scores"], [s["combined"] for s in old], rtol=0, atol=1e-12) or
                (method != "V02" and old[0]["appearances"][0]["appearance"] != row["appearance"])):
            raise ValueError("Original replay drift: " + method)


def changes(rows, base):
    return {name: [row["index"] for row, old in zip(rows, base, strict=True)
                   if (row["rank"] == 1) == hit and (old["rank"] == 1) != hit]
            for name, hit in (("fixed", True), ("lost", False))}


def summary(rows, baseline, control=None):
    return dict(hits=[sum(r["rank"] <= k for r in rows) for k in (1, 3, 5)],
                family=sum(r["family"] for r in rows), winners=Counter(r["appearance"] for r in rows),
                margin=mean(r["margin"] for r in rows), lead=mean(r["lead"] for r in rows),
                vsV02=changes(rows, baseline), vsV05=changes(rows, control) if control is not None else None)


def replay():
    data, pack = frozen("inputs"), frozen("v05")
    cases = [c for c in data["cases"] if c["role"] == "held"]
    previous = {r["index"]: r for r in frozen("results")["results"] if r["role"] == "held"}
    rows = pack["rows"]
    if (len(cases) != 49 or len({c["sha256"] for c in cases}) != 49 or len(rows) != 28 or
            rows.keys() != data["baseline"].keys() or any(
                c["sha256"] != previous[c["index"]]["sha256"] or c["target"] != previous[c["index"]]["target"]
                for c in cases)):
        raise ValueError("Incompatible V05 cases")
    images = np.stack([vector(c["image"]) for c in cases])
    vectors = {k: vector(v) for k, v in pack["vectors"].items()}
    baseline = {k: [(float(x), "pooled") for x in images @ vector(v)] for k, v in data["baseline"].items()}
    base = evaluate(baseline, cases, data["families"])
    verify(base, previous, "V02")
    results = {"V02": base}
    report = {"V02": summary(base, base)}
    coverage = {}
    for field, original in (("feature", "A"), ("region", "B")):
        for mode in ("original", "A", "B", "C"):
            key = field + "-" + mode
            info, methods = compare(rows, field, mode, vectors, images)
            coverage[key] = info
            for method, values in methods.items():
                output = evaluate(values, cases, data["families"])
                if mode == "original" and method == "mean":
                    verify(output, previous, original)
                name = key + "-" + method
                results[name] = output
                report[name] = summary(output, base, results[field + "-original-mean"])
    # Retain the prior colour-weighted control verbatim without fitting weights.
    colour = {}
    for key in rows:
        colour[key] = []
        for case in cases:
            old = previous[case["index"]]["methods"]
            if old["equal"] != old["B"]:
                raise ValueError("Equal regional controls diverged")
            item = next(r for r in old["colour"] if r["id"] == key)
            colour[key].append((item["combined"], item["appearances"][0]["appearance"]))
    control = evaluate(colour, cases, data["families"])
    verify(control, previous, "colour")
    results["original-colour"] = control
    report["original-colour"] = summary(control, base, control)
    return dict(pins=PINS, coverage=coverage, report=report, results=results)


if __name__ == "__main__":
    name = sys.argv[1]
    if not name.replace("-", "").isalnum():
        raise ValueError("Provide a fresh run name")
    path = ROOT / "v05-2" / (name + ".json")
    payload = replay()
    path.parent.mkdir(exist_ok=True)
    with path.open("x", encoding="utf8") as stream:
        json.dump(payload, stream, allow_nan=False)
    for key, info in payload["coverage"].items():
        if info["missing"]:
            print(key, "Unavailable for", info["missing"])
    for key, row in payload["report"].items():
        print(key, row["hits"], row["family"], row["winners"], round(row["margin"], 5),
              round(row["lead"], 5), row["vsV02"]["fixed"], len(row["vsV02"]["lost"]))
