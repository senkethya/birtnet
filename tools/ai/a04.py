"""AI-A04.1. Replay two linear layers on the same original ten slots."""
import sys
from itertools import product
from statistics import mean

import numpy as np
from a03 import PREVIOUS, enhance, stage
from a03_five import OUT, frozen
from a03_split import ROOT, INVENTORY, OUTPUTS, digest
from a01 import read, save

BASES = ("baseline", "V02", "E04", "maximum-75", "five-maximum-75")
JOINT = ((.5, .25, .25), (.25, .5, .25), (.25, .25, .5), (1/3,) * 3,
         (.2, .4, .4), (.1, .45, .45), (.5, .1, .4), (.5, .4, .1))


def effective(order, c, r):
    b = (1 - c) * (1 - r)
    if order == "H01":
        return b, c * (1 - r), r
    if order == "H02":
        return b, c, r * (1 - c)
    raise ValueError("Expected a sequential order")


def configurations():
    configs = {}
    for order, c, r in product(("H01", "H02"), (.25, .5, .75), (.25, .5, .75)):
        label = f"{order}-{int(c*100)}-{int(r*100)}"
        weights = effective(order, c, r)
        configs[label] = dict(order=order, c=c, r=r, weights=weights)
        configs["control-" + label] = dict(order="H03", weights=weights)
    for i, weights in enumerate(JOINT, 1):
        configs[f"J{i:02}"] = dict(order="H03", weights=weights)
    return configs


def hybrid(initial, taxonomy, traits, images, config):
    if traits.keys() != images.keys():
        raise ValueError("Unequal coverage")
    order = config["order"]
    middle = None
    if order == "H03":
        b, c, r = config["weights"]
        joint = {k: b * taxonomy[k] + c * traits[k] + r * images[k] for k in traits}
        result = enhance(initial, taxonomy, joint, 1)
    else:
        layers = [(traits, config["c"]), (images, config["r"])]
        if order == "H02":
            layers.reverse()
        middle = enhance(initial, taxonomy, *layers[0])
        # Keep the original slots and original tie order. Pass scores by UUID.
        result = enhance(initial, middle["combined"], *layers[1])
    return dict(middle=middle, **result)


def summarize(cases, names, label):
    rows = [dict(k=10, initial=c["initial"], expected=c["expected"], rank=c["rank"],
                 traits=c["traits"], **c["results"][label]) for c in cases]
    stats = stage.summarize(rows, names)
    stats["mrr"] = mean(1 / r["after"] for r in rows)
    if rows[0].get("middle"):
        stats["middleTop1"] = sum(r["middle"]["final"][0] == r["expected"] for r in rows)
        stats["reversals"] = [c["index"] for c, r in zip(cases, rows, strict=True)
                              if r["rank"] != 1 and r["middle"]["final"][0] == r["expected"]
                              and r["after"] != 1]
    # Diagnostic only. Compare within the movable slots where the target was retrieved.
    pairs = []
    for r in rows:
        rivals = [r["combined"][k] for k in r["traits"] if k != r["expected"]]
        if r["expected"] in r["traits"] and rivals:
            pairs.append((r["combined"][r["expected"]], max(rivals)))
    if pairs:
        stats["pairScores"] = [len(pairs), mean(x for x, _ in pairs), mean(y for _, y in pairs)]
    for prefix, base in (("base", "baseline"), ("five", BASES[-1])):
        for change, before in (("fixed", False), ("lost", True)):
            stats[prefix + "_" + change] = [c["index"] for c in cases
                if (c["results"][base]["after"] == 1) == before
                and (c["results"][label]["after"] == 1) != before]
    return stats


def evaluate():
    source = OUT / "run-1/cases.json"
    if digest(source) != "d49c3b334f0f139cb33d1e80f3c977a73e2dc80392ab0e2e33ff0cfcd7e23731":
        raise ValueError("Unexpected five-shot inputs")
    if (digest(PREVIOUS / "V02.npz") != "9c4539b48b5d61b894d6547cdb61fd05fe6b21d83b44886f21ceebd7612d2b85"
            or digest(INVENTORY / "images.npz") != read(INVENTORY / "info.json")["cache"]):
        raise ValueError("Changed characteristic or query cache")
    previous = read(source)
    selection = frozen()
    if [c["photo"]["sha256"] for c in previous["cases"]] != selection["queries"]:
        raise ValueError("Changed queries")
    configs = configurations()
    names = read(ROOT / "run-1/cases.json")["names"]
    covered = selection["references"]
    cases = []
    errors = {}
    with np.load(INVENTORY / "images.npz") as cache, np.load(PREVIOUS / "V02.npz") as vectors:
        for case in previous["cases"]:
            initial, tax = case["initial"], case["taxonomy"]
            if len(tax) != 623 or initial != sorted(tax, key=tax.get, reverse=True)[:10]:
                raise ValueError("Changed retrieval")
            target, photo = case["expected"], case["photo"]
            query = cache[photo["sha256"]].astype(float)
            all_c = {k: float(query @ vectors[k][0].astype(float)) for k in covered}
            all_r = {k: case["five"][k]["maximum"] for k in covered}
            traits = {k: all_c[k] for k in initial if k in covered}
            images = {k: all_r[k] for k in traits}
            if traits != case["evidence"]["characteristic"]:
                raise ValueError("V02 mismatch")
            results = {k: case["results"][k] for k in BASES}
            for label, config in configs.items():
                result = hybrid(initial, tax, traits, images, config)
                result["after"] = result["final"].index(target)+1 if target in initial else case["rank"]
                results[label] = result
                if label.startswith("control-"):
                    key = label.removeprefix("control-")
                    seq = results[key]
                    delta = max(abs(seq["combined"][k] - result["combined"][k]) for k in initial)
                    errors[key] = max(errors.get(key, 0), delta)
                    if delta > 1e-12 or result["final"] != seq["final"]:
                        raise ValueError("Equivalent joint mismatch")
            cases.append(dict(index=photo["index"], sha256=photo["sha256"], expected=target,
                              rank=case["rank"], initial=initial, taxonomy=tax, order=case["order"],
                              traits=traits, characteristic=all_c, reference=all_r, results=results))
    groups = {"all": cases, **{name: [c for c in cases if c["expected"] == key] for key, name in names.items() if key in covered}}
    summary = {name: {k: summarize(group, names, k) for k in (*BASES, *configs)}
               for name, group in groups.items()}
    return dict(selection=previous["selection"], configs=configs, errors=errors, names=names, cases=cases), summary


def run(name):
    out = OUTPUTS / "ai-a04-1" / name
    if not name.replace("-", "").isalnum() or out.exists():
        raise ValueError("Use a fresh run name")
    data, summary = evaluate()
    out.mkdir(parents=True)
    save(out / "cases.json", data)
    save(out / "summary.json", summary)
    print(out, digest(out / "cases.json"), max(data["errors"].values()))


if __name__ == "__main__":
    run(sys.argv[1])
