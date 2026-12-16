"""AI-A04.3. Replay the pinned AI-A04.2 evidence without encoding images."""
import sys
from collections import Counter
from statistics import mean

from a01 import read, save
from a03 import enhance
from a04_global import OUT, digest, score

SOURCE = OUT / "run-1/cases.json"
PIN = "2f3ac5108da65182987583e87255a76f36445d2f2414163dd3ebb62e70602b3c"
FILTERS = dict(F01=(10, 5, 2), F02=(10, 5, 3), F03=(20, 10, 5),
               F04=(20, 5, 2), F05=(20, 10, 2))
MODES = ("C01", "C02", "C03", "C04")


def layer(active, evidence, limit, cumulative, original):
    # Carry surviving slots forward. Only score ties consult taxonomy rank.
    available = sorted(evidence, key=lambda i: (-evidence[i], original.index(i)))
    if cumulative:
        ranked = available
    else:
        slots = iter(available)
        ranked = [next(slots) if k in evidence else k for k in active]
    kept = [k for i, k in enumerate(ranked) if i < limit or k not in evidence]
    return dict(ranked=ranked, scores=evidence, kept=kept)


def cascade(case, mode, limits):
    k, middle, end = limits
    if mode not in MODES or not 0 < end <= middle <= k <= len(case["order"]):
        raise ValueError("Invalid cascade")
    initial = case["order"][:k]
    b, c, r = (case[key] for key in ("taxonomy", "characteristic", "reference"))
    cumulative = mode in ("C03", "C04")
    first, last = (r, c) if mode in ("C01", "C03") else (c, r)

    def evaluate(ids, channel, limit, joint=False):
        if cumulative:
            values = {i: score(b[i], c.get(i) if joint or channel is c else None,
                               r.get(i) if joint or channel is r else None,
                               "P02", (1, 1, 1), (None, None)) for i in ids}
        else:
            values = {i: channel[i] for i in ids if i in channel}
        return layer(ids, values, limit, cumulative, initial)

    second = evaluate(initial, first, middle)
    third = evaluate(second["kept"], last, end, True)
    return dict(second=second, third=third)


def observations(case, stages, control=None):
    target, order = case["target"], case["order"]
    initial, middle, final = stages
    rank = final.index(target) + 1 if target in final else None
    removed = next((i for i, ids in enumerate(stages, 1) if target not in ids), None)
    winner = final[0]
    false = [v for j, v in enumerate(final) if v != target and v in case["reference"]
             and j < order.index(v)]
    return dict(index=case["index"], rank=rank, eliminated=removed, counts=list(map(len, stages)),
                winner=winner, falsePromotions=false, falseWin=winner in false,
                gain=rank == 1 and case["rank"] != 1, loss=rank != 1 and case["rank"] == 1,
                rescuedWithoutCut=removed == 2 and target in (control or []),
                winWithoutCut=removed == 2 and bool(control) and control[0] == target)


def evaluate_case(case):
    order = case["order"]
    short = order[:10]
    ref = {i: case["reference"][i] for i in short if i in case["reference"]}
    five = enhance(short, case["taxonomy"], ref, .75)["final"]
    controls = {"B": order, "Five": five, "Fixed": case["results"]["10-P01-W02"]["final"],
                "Global": case["results"]["20-P02-W02"]["final"]}
    results = {}
    for label, head in controls.items():
        # Comparators rerank a prefix but never discard the tail.
        results[label] = observations(case, (order, order, head + order[len(head):]))
    for mode in MODES:
        for label, limits in FILTERS.items():
            k, _, end = limits
            no_cut = f"{mode}-N{k}-{end}"
            if no_cut not in results:
                path = cascade(case, mode, (k, k, end))
                final = path["third"]["kept"]
                if mode in ("C03", "C04") and final != case["results"][f"{k}-P02-W02"]["final"][:end]:
                    raise ValueError("P02 control changed")
                results[no_cut] = dict(**path, **observations(case, (order[:k], path["second"]["kept"], final)))
            path = cascade(case, mode, limits)
            stages = order[:k], path["second"]["kept"], path["third"]["kept"]
            obs = observations(case, stages, results[no_cut]["third"]["kept"])
            results[mode + "-" + label] = dict(**path, **obs)
    return dict(index=case["index"], sha256=case["sha256"], target=case["target"], results=results)


def summarize(rows, label):
    records = [row["results"][label] for row in rows]
    ranks = Counter(r["rank"] for r in records)
    sizes = [dict(Counter(values)) for values in zip(*(r["counts"] for r in records))]
    survival = [sum(r["eliminated"] is None or r["eliminated"] > i for r in records) for i in (1, 2, 3)]
    depth = min(sizes[-1])
    return dict(n=len(rows), survival=survival, sizes=sizes,
                hits=[sum(ranks[i] for i in range(1, k+1)) if k <= depth else None for k in (1, 2, 3, 5)],
                mrr=mean(1/r["rank"] if r["rank"] else 0 for r in records),
                falsePromotions=sum(len(r["falsePromotions"]) for r in records),
                **{key: [r["index"] for r in records if r[key]] for key in
                   ("gain", "loss", "falseWin", "rescuedWithoutCut", "winWithoutCut")})


def run(name):
    out = OUT.parent / "ai-a04-3" / name
    if not name.replace("-", "").isalnum() or out.exists() or digest(SOURCE) != PIN:
        raise ValueError("Expected fresh output and frozen AI-A04.2 cases")
    data = read(SOURCE)
    cases, report = {}, {}
    for group, source in data["populations"].items():
        cases[group] = rows = [evaluate_case(case) for case in source]
        subsets = {"all": rows}
        for row in rows:
            subsets.setdefault(data["names"][row["target"]], []).append(row)
        report[group] = {key: {label: summarize(items, label) for label in rows[0]["results"]}
                         for key, items in subsets.items()}
    out.mkdir(parents=True)
    save(out / "summary.json", report)
    save(out / "cases.json", dict(source=PIN, filters=FILTERS, populations=cases))
    print(out, digest(out / "cases.json"))


if __name__ == "__main__":
    run(sys.argv[1])
