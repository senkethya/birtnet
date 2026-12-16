"""AI-A02.4: replay taxonomy retrieval and rerank only occupied characteristic slots."""
import argparse
import sys

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import a02
from a01 import ASSETS, package, quant, read, save, sha256
from a02_images import ROOT, signature
from species_embeddings import require

SIZES = (5, 10, 20)
WEIGHTS = (0, 0.10, 0.25, 0.50, 0.75, 1)


def rerank(shortlist, taxonomy, traits, weight):
    """Stable sort among covered slots. Never move an uncovered candidate."""
    slots = [i for i, key in enumerate(shortlist) if key in traits]

    def score(key):
        return (1 - weight) * taxonomy[key] + weight * traits[key]

    ordered = sorted((shortlist[i] for i in slots), key=score, reverse=True)
    final = list(shortlist)
    for slot, key in zip(slots, ordered):
        final[slot] = key
    return final


def inputs():
    master, manifest, rows = package()
    ids = [row["speciesId"] for row in rows]
    source = ROOT / "inventory-2"
    info = read(source / "info.json")
    require(info["signature"] == signature() and info["master"] == manifest["masterSha256"]
            and info["cache"] == sha256(source / "images.npz"), "Image cache mismatch")
    control = read(ROOT / "control-4/settings.json")
    traits = read(ROOT / "traits-2/settings.json")
    for settings in (control, traits):
        require(settings["candidates"] == ids and settings["matrix"] == manifest["sha256"]
                and settings["inventory"] == source.name and settings["revision"] == manifest["revision"]
                and settings["inventoryHash"] == sha256(source / "manifest.json"), "Incompatible run")
    entries = read(ROOT / "review-1.json")
    approved = a02.validate(entries, master["species"])
    require(len(approved) == 6 and set(approved) <= set(ids) and entries == traits["input"]
            and control["control"] and not traits["control"] and not traits["separate"]
            and not traits["named"] and traits["weight"] == 1, "Expected six reviewed pooled vectors")
    with np.load(ROOT / "traits-2/overlay.npz") as overlay:
        require(set(overlay.files) == set(approved), "Coverage mismatch")
        vectors = {}
        for key, v in overlay.items():
            require(v.shape == (1, 768) and abs(np.linalg.norm(v) - 1) < 1e-5, "Invalid trait vector")
            vectors[key] = v[0].astype(np.float64)
    records = read(ROOT / "control-4/records.json")
    photos = {p["sha256"]: p["id"] for p in read(source / "manifest.json")
              if p["split"] not in ("quarantine", "review") and p["id"] in ids
              and (p["source"] == "test" or p["id"] in approved)}
    require(len(records) == len(photos) == 195 and
            {r["sha256"]: r["expected_id"] for r in records} == photos, "Photo mismatch")
    with np.load(source / "images.npz") as cache:
        images = np.stack([cache[r["sha256"]] for r in records]).astype(np.float64)
    matrix = np.fromfile(ASSETS / "text.f32", "<f4").reshape(-1, 768)
    scores = a02.score(images, matrix[[r["row"] for r in rows]], {})
    names = {s["id"]: s["englishName"] for s in master["species"] if s["id"] in ids}
    return ids, names, records, images, scores, vectors


def evaluate():
    ids, names, records, images, scores, vectors = inputs()
    cases = []
    for row, image, values in zip(records, images, scores, strict=True):
        expected = row["expected_id"]
        taxonomy = dict(zip(ids, values.tolist()))
        order = sorted(ids, key=taxonomy.get, reverse=True)
        rank = order.index(expected) + 1
        require(rank == row["correct_rank"] and abs(taxonomy[expected] - row["correct_score"]) < 1e-12
                and order[:5] == [p["id"] for p in row["top_five"]]
                and all(abs(taxonomy[p["id"]] - p["cosine"]) < 1e-12 for p in row["top_five"]),
                "Stage 1 differs from control-4")
        for k in SIZES:
            initial = order[:k]
            traits = {key: float(image @ vectors[key]) for key in initial if key in vectors}
            for w in WEIGHTS:
                final = rerank(initial, taxonomy, traits, w)
                cases.append(dict(sha256=row["sha256"], split=row["split"], expected=expected,
                                  group="six" if expected in vectors else "other", k=k, weight=w,
                                  rank=rank, after=final.index(expected)+1 if rank <= k else rank,
                                  initial=initial, final=final, traits=traits,
                                  taxonomy={key: taxonomy[key] for key in initial}))
    return names, cases


def summarize(rows, names):
    def confusion(source, dest):
        return sum(names[r["expected"]] == source and names[r["final"][0]] == dest for r in rows)

    k = rows[0]["k"]
    retrieved_errors = [r for r in rows if 1 < r["rank"] <= k]
    return dict(n=len(rows), retrieved=sum(r["rank"] <= k for r in rows),
                absent=sum(r["rank"] > k for r in rows),
                no_pair=sum(len(r["traits"]) < 2 for r in rows),
                blocked=sum(r["expected"] not in r["traits"] or r["initial"][0] not in r["traits"]
                            for r in retrieved_errors),
                top1=sum(r["after"] == 1 for r in rows),
                top3=sum(r["after"] <= 3 for r in rows),
                top5=sum(r["after"] <= 5 for r in rows),
                corrected=sum(r["rank"] > 1 and r["after"] == 1 for r in rows),
                lost=sum(r["after"] > 1 and r["rank"] == 1 for r in rows),
                blue_fairy=confusion("Blue Pitta", "Fairy Pitta"),
                fairy_blue=confusion("Fairy Pitta", "Blue Pitta"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run")
    name = parser.parse_args().run
    require(name.replace("-", "").isalnum(), "Use a fresh run name")
    out = quant.OUTPUTS / "ai-a02-4" / name
    require(not out.exists(), "Run already exists")
    names, cases = evaluate()
    summary = []
    for group in ("six", "other"):
        for k in SIZES:
            for w in WEIGHTS:
                rows = [r for r in cases if (r["group"], r["k"], r["weight"]) == (group, k, w)]
                summary.append(dict(group=group, k=k, weight=w, **summarize(rows, names)))
    out.mkdir(parents=True)
    save(out / "cases.json", dict(names=names, cases=cases))
    save(out / "summary.json", summary)
    print(len(cases), "case comparisons saved in", out)


if __name__ == "__main__":
    main()
