"""Score saved AI-A01 vectors in the same permanent UUID order as Identify."""
from pathlib import Path
from statistics import median

import numpy as np

from a01 import ASSETS, evaluate, identify, package, read, save, sha256, text
from a01_inventory import OUT


def summarize(rows):
    hits = sum(r["correct_rank"] <= 3 for r in rows)
    family = sum(r["family_hit"] for r in rows)
    return dict(evaluate.metrics(rows), top3_correct=hits, top3_accuracy=hits / len(rows),
                mrr=sum(1 / r["correct_rank"] for r in rows) / len(rows),
                family_hits=family, cross_family=len(rows) - family, median_ms=median(r["inference_ms"] for r in rows))


def cohort(item, in_scope):
    if item["source"] == "photos":
        return "exploratory"
    if not in_scope:
        return "excluded"
    return "tentative" if item["split"] == "review" else "evaluation"


def analyze():
    master, manifest, eligible = package()
    families = {s["id"]: s["scientificName"] for s in master["families"]}
    genera = {g["id"]: families[g["familyId"]] for g in master["genera"]}
    birds = {s["id"]: dict(id=s["id"], english=s["englishName"], name=s["scientificName"],
                           family=genera[s["genusId"]]) for s in master["species"]}
    candidates = [birds[r["speciesId"]] for r in eligible]
    ids = [s["id"] for s in candidates]
    vectors = np.fromfile(ASSETS / "text.f32", "<f4").reshape(-1, 768)
    matrix = vectors[[r["row"] for r in eligible]].astype(np.float64)
    inventory = {Path(r["path"]): r for r in read(OUT / "manifest.json")}
    reference = {i["sha256"] for i in inventory.values() if i["source"] == "photos"}
    for path, item in inventory.items():
        text.require(sha256(path) == item["sha256"], "Inventory changed")
    records = []
    counts = []
    for folder in [OUT, OUT / "nef"]:
        run = read(folder / "run.json")
        text.require(run["matrix"] == manifest["sha256"] and run["candidates"] == eligible,
                     "Candidate drift")
        for model in ("torch", "fp32", "int8"):
            data = read(folder / (model + ".json"))
            for (path, digest), feature, ms in zip(run["files"], data["features"], data["inferenceMs"], strict=True):
                item = inventory[Path(path)]
                text.require(item["sha256"] == digest, "Input changed")
                image = np.asarray(feature[0])
                text.require(image.shape == (768,) and abs(np.linalg.norm(image) - 1) < 1e-5, "Invalid image")
                scores = matrix @ image
                ranked = identify.rank(candidates, scores.tolist(), manifest["logitScale"])
                key = item["id"]
                target = birds[key]
                in_scope = key in ids
                row = evaluate.record(path, target if in_scope else dict(target, id=None), ranked, ms)
                row.update(model=model, test_only=item["source"] == "test" and digest not in reference,
                           sha256=digest, expected_id=key, expected_family=target["family"],
                           family_hit=ranked[0]["family"] == target["family"],
                           correct_score=float(scores[ids.index(key)]) if in_scope else None,
                           cohort=cohort(item, in_scope))
                records.append(row)
    text.require(len(records) == 3 * len({r["photo"] for r in records}), "Repeated input")
    save(OUT / "results.json", records)
    flat = [evaluate.flatten(r) for r in records]
    evaluate.write_csv(OUT / "results.csv", flat, flat[0].keys())
    priority = [r for r in flat if r["cohort"] == "exploratory"]
    evaluate.write_csv(OUT / "priority.csv", priority, flat[0].keys())
    for group_name in ("evaluation", "test_only", "exploratory", "tentative"):
        for model in ("torch", "fp32", "int8"):
            subset_name = "evaluation" if group_name == "test_only" else group_name
            group = [r for r in records if r["cohort"] == subset_name and r["model"] == model]
            if group_name == "test_only":
                group = [r for r in group if r["test_only"]]
            if not group:
                continue
            for name in ["ALL", *sorted({r["expected_english"] for r in group})]:
                subset = [r for r in group if name in ("ALL", r["expected_english"])]
                counts.append(dict(cohort=group_name, model=model, species=name, **summarize(subset)))
    evaluate.write_csv(OUT / "per_species.csv", counts, counts[0].keys())


if __name__ == "__main__":
    analyze()
