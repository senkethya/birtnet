"""R16.0 shortlist diagnostics. No image encoding or changes to the frozen classifier."""
import base64
import csv
import hashlib
import json
from collections import Counter
from importlib.metadata import version
from pathlib import Path
from statistics import mean
from urllib.parse import urlsplit

import numpy as np

AI = Path(__file__).resolve().parent
ROOT = AI.parents[1]
BASE = AI / "outputs/r15.5"
OUT = AI / "outputs/r16.0"
PATCH = ROOT / "C-V10.0-diagnostic-patch-42.json"
V08 = AI / "outputs/v08/private/v08.json"
IMAGES = AI / "outputs/r14/private/images.json"


def check(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_bytes())


def save(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False, indent=2), encoding="utf8")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def table(name):
    with (BASE / name).open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def vector(data):
    x = np.frombuffer(base64.b64decode(data, validate=True), "<f4")
    check(x.shape == (768,) and abs(np.linalg.norm(x) - 1) < 1e-4, "Invalid embedding")
    return x.astype(float)


def replay():
    pins = {"manifest.json": "8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983",
            "summary.json": "68ab5824560fb816462d910f6d61fc72a89fed145a07ffc8739ce7a575c2e5a2",
            "replay.json": "96eff3f4e774159ad557fe69dc6300e7f96b63d93bd73ac2e5ba5bc6a8d80d99"}
    for name in ("manifest.json", "summary.json"):
        pins.update(read(BASE / name)["sha256"])
    for name, expected in pins.items():
        check(digest(BASE / name) == expected, name)
    manifest = read(BASE / "manifest.json")
    for path, key in [(IMAGES, "images"), (V08, "v08")]:
        check(digest(path) == manifest["evaluation"][key], key)
    hashes = {r["photoSha256"]: r["officialVectorSha256"] for r in read(BASE / "cache.json")}
    images = {r["sha256"]: r["O"] for r in read(IMAGES)}
    refs = {r["sha256"]: r for r in read(BASE / "replay.json")["results"]}
    cases = table("cases.csv")
    check(len(cases) == len(images) == 322 and set(images) == set(refs) == set(hashes)
          == {c["sha256"] for c in cases}, "Incomplete frozen cache")
    rows = read(BASE / "baseline.json")["rows"]
    keep = [i for i, r in enumerate(rows) if r["policy"] == "verifiedRecorded"]
    ids = [rows[i]["id"] for i in keep]
    check(len(set(ids)) == len(ids) == 625, "Recorded scope")
    matrix = np.fromfile(BASE / "baseline.f32", "<f4").reshape(711, 768)[keep].astype(float)
    hits = Counter()
    for c in cases:
        h = c["sha256"]
        check(hashlib.sha256(base64.b64decode(images[h])).hexdigest() == hashes[h], h)
        # Match rankCandidates' left-to-right JS Number accumulation and stable ties.
        scores = np.cumsum(matrix * vector(images[h]), axis=1)[:, -1]
        order = np.argsort(-scores, kind="stable").tolist()
        top = [[ids[i], float(scores[i])] for i in order[:10]]
        rank = order.index(ids.index(c["uuid"])) + 1 if c["uuid"] in ids else None
        check(top == refs[h]["top10"] and rank == (int(c["rank"]) if c["rank"] else None)
              and top[0][0] == c["winnerId"], f"Replay mismatch {h}")
        c["top10"] = top
        del c["top20"]
        if c["group"] == "unflagged" and rank:
            hits.update(k for k in (1, 3, 5, 10) if rank <= k)
    groups = Counter((c["group"], c["status"]) for c in cases)
    check(hits == {1: 254, 3: 288, 5: 293, 10: 295} and groups == {
        ("unflagged", "correct"): 254, ("unflagged", "incorrect"): 41,
        ("unflagged", "unavailable"): 5, ("flagged", "incorrect"): 21,
        ("unresolved", "unresolved"): 1}, "Frozen counts")
    return cases, images, manifest, dict(pins=pins, hits=hits, recorded=len(ids), exactTop10=len(cases),
                                        groups={str(k): v for k, v in groups.items()})


def identities(records, birds):
    check(len(records) == len({r["speciesId"] for r in records}), "Duplicate UUID")
    for r in records:
        b = birds[r["speciesId"]]
        check((b["english"], b["scientific"]) == (r["englishName"], r["scientificName"]), b["english"])


def validate(cases, manifest):
    patch, old = read(PATCH), read(V08)
    birds = {r["uuid"]: r for r in table("bySpecies.csv")}
    check(digest(PATCH) == "c2daee07c6f7a9f3bc40e77b94df0fd28e68f1ee9ae3e1a308b1ebf510d5a6d3", "Patch checksum")
    check(patch["baseline"] == "R15.5" and patch["researchOnly"] and not patch["publicationApproved"]
          and old["revision"] == manifest["revision"], "Wrong inputs")
    for name, pin in patch["inputHashes"].items():
        path = name.replace("(4)", "").replace("(3)", "")
        check((old["source"] if name.startswith("V08") else digest(BASE / path)) == pin, name)
    identities(patch["species"], birds)
    species = {s["speciesId"]: s for s in patch["species"]}
    for path in ROOT.glob("C-V09.*711.json"):
        records = read(path)["species"]
        check(len(records) == 711, path.name)
        identities([r for r in records if r["speciesId"] in species], birds)
        check(species.keys() <= {r["speciesId"] for r in records}, path.name)
    for uid, r in old["rows"].items():
        check(r["scientificName"] == birds[uid]["scientific"], uid)
    texts = []
    for uid, s in species.items():
        b = birds[uid]
        check(all(s[k] == b[k] for k in ("family", "genus", "representation"))
              and b["eligible"] == "True" and (uid in old["rows"]) == s["v08EncodedAtR155"]
              and int(b["photos"]) == s["evaluatedPhotos"] and int(b["errors"]) == s["errors"]
              and not s["allowAutomaticOverride"] and s["reviewStatus"].endswith("review-pending"), uid)
        check(s["sourceUrls"] and all(urlsplit(u).scheme == "https" and urlsplit(u).hostname
                                     for u in s["sourceUrls"]), uid)
        variants = s["variants"]
        for key in ("scope", "text"):
            check(len({v[key] for v in variants if v[key].strip()}) == len(variants) > 0, uid)
        texts.extend(v["text"] for v in variants)
    observed = Counter((c["uuid"], c["winnerId"]) for c in cases
                       if c["group"] == "unflagged" and c["status"] == "incorrect")
    pairs = patch["confusionPairs"]
    for p in pairs:
        for key in ("target", "competitor"):
            check(species[p[key+"Id"]]["englishName"] == p[key], p[key])
    check(len(pairs) == len(observed) == 25 and observed == {
        (p["targetId"], p["competitorId"]): p["primaryMisses"] for p in pairs}, "Pair mismatch")
    check(len(species) == 42 and len(texts) == 67 and len(species.keys() & old["rows"].keys()) == 31,
          "Patch size")
    return species, pairs, old, birds, sorted(set(texts))


def encode(texts, old):
    from prompt_lab import a02, independent
    identify = a02.identify
    tokenizer = identify.open_clip.get_tokenizer(f"local-dir:{identify.MODEL_DIR}")
    check(identify.REVISION == old["revision"] and tokenizer.context_length == 77, "Encoder mismatch")
    tokens = {t: len(tokenizer.encode(t)) + 2 for t in texts}
    check(max(tokens.values()) <= 77, tokens)
    check(all(len(tokenizer.encode(t)) + 2 == n <= 77 for t, n in old["tokens"].items()), "V08 tokens")
    key = dict(revision=identify.REVISION, tokenizer=type(tokenizer).__name__, context=77,
               openClip=version("open_clip_torch"), precision="CPU FP32", tokens=tokens)
    name = "text-" + hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest() + ".json"
    path = OUT / name
    if not path.exists():
        batch = independent(texts, tokenizer, a02.encoder())
        save(name, dict(key=key, vectors={t: r["vector"] for t, r in zip(texts, batch["rows"], strict=True)}))
    cache = read(path)
    check(cache["key"] == key and set(cache["vectors"]) == set(texts), "Stale text cache")
    return {t: vector(v) for t, v in cache["vectors"].items()}, dict(**key, file=name, sha256=digest(path))


def prepare():
    cases, images, manifest, checks = replay()
    print(checks["hits"], flush=True)
    species, pairs, old, birds, texts = validate(cases, manifest)
    OUT.mkdir(exist_ok=True)
    vectors, metadata = encode(texts, old)
    save("verification.json", dict(**checks, patch=digest(PATCH), manifest=manifest, text=metadata))
    return cases, images, species, pairs, old, birds, vectors, metadata


def shortlist(image, top, species, old, vectors):
    """Only retrieved IDs enter. No label, rank weighting or fallback score."""
    check(len(top) == len({uid for uid, _ in top}) == 10, "Shortlist size")
    result = {}
    for rank, (uid, score) in enumerate(top, 1):
        prompt = old["rows"].get(uid, {}).get("prompt")
        v08 = float(np.cumsum(vector(old["vectors"][prompt]) * image)[-1]) if prompt else None
        variants = [dict(**v, cosine=float(np.cumsum(vectors[v["text"]] * image)[-1]))
                    for v in species.get(uid, {}).get("variants", [])]
        ordered = sorted(variants, key=lambda v: v["cosine"])
        row = dict(rank=rank, official=score, v08=v08, prompt=prompt, variants=variants,
                   count=len(variants), maximum=None, mean=None)
        if ordered:
            row.update(best=ordered[-1]["scope"], worst=ordered[0]["scope"],
                       maximum=ordered[-1]["cosine"], mean=mean(v["cosine"] for v in ordered))
        result[uid] = row
    covered = [r for r in result.values() if r["count"]]
    for r in covered:
        for metric in ("maximum", "mean"):
            r[metric+"Rank"] = 1 + sum(other[metric] > r[metric] for other in covered)
    return result


METRICS = ("official", "v08", "maximum", "mean")


def compare(a, b):
    delta = {k: a[k]-b[k] if None not in (a[k], b[k]) else None for k in METRICS}
    scopes = {v["scope"]: v["cosine"] for v in b["variants"]}
    controls = {v["scope"]: v["cosine"] - scopes[v["scope"]]
                for v in a["variants"] if v["scope"] in scopes}
    return dict(delta=delta, agrees={k: None if d is None or d == 0 else d > 0 for k, d in delta.items()},
                sameScope=controls)


def counts(rows, metric):
    values = [r["delta"][metric] for r in rows if r["delta"][metric] is not None]
    return dict(n=len(values), positive=sum(v > 0 for v in values), negative=sum(v < 0 for v in values),
                ties=values.count(0), meanMargin=mean(values) if values else None)


def stats(rows):
    matched = [r for r in rows if r["delta"]["v08"] is not None]
    controls = [dict(delta={"same": d}) for r in rows for d in r["sameScope"].values()]
    return dict(n=len(rows), photos=len({r["sha256"] for r in rows}),
                **{k: counts(rows, k) for k in METRICS}, sameScope=counts(controls, "same"),
                matched={k: counts(matched, k) for k in ("maximum", "mean")})


def export(name, rows):
    with (OUT / (name + ".csv")).open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(dict.fromkeys(k for row in rows for k in row)))
        writer.writeheader()
        for row in rows:
            writer.writerow({k: json.dumps(v, ensure_ascii=False, allow_nan=False)
                             if isinstance(v, (dict, list)) else v for k, v in row.items()})


def evaluate():
    cases, images, species, pairs, old, birds, vectors, metadata = prepare()
    prompts, missing, observations = [], [], []
    for c in cases:
        h = c["sha256"]
        ranked = shortlist(vector(images[h]), c["top10"], species, old, vectors)
        c["scores"] = ranked
        c["supported"] = sum(bool(r["count"]) for r in ranked.values())
        c["v08Supported"] = sum(r["v08"] is not None for r in ranked.values())
        c["partition"] = c["group"] if c["group"] != "unflagged" else c["status"]
        for uid, row in ranked.items():
            info = dict(sha256=h, partition=c["partition"], uuid=uid, english=birds[uid]["english"],
                        rank=row["rank"], official=row["official"], representation=birds[uid]["representation"])
            if not row["count"] or row["v08"] is None:
                missing.append(dict(**info, missingV08=row["v08"] is None, missingV10=not row["count"]))
            for v in row["variants"] + ([dict(scope="combined", text=row["prompt"], cosine=row["v08"])]
                                        if row["prompt"] else []):
                new = v["scope"] != "combined"
                prompts.append(dict(**info, dataset="C-V10.0" if new else "C-V08", **v,
                                    tokens=(metadata if new else old)["tokens"][v["text"]],
                                    revision=metadata["revision"], preprocessing="R15.5/O INT8 bilinear 224"))
        for p in pairs:
            x, y = p["targetId"], p["competitorId"]
            target = c["uuid"]
            member = target in (x, y)
            if not member and not (x in ranked and y in ranked):
                continue
            a, b = (y, x) if target == y else (x, y)
            both = a in ranked and b in ranked
            role = "unknown" if not target else "both-negative" if not member else (
                "correct" if c["status"] == "correct" else "miss" if c["winnerId"] == b else "other")
            rec = dict(sha256=h, partition=c["partition"], splitReview=c["splitReview"], reviewFlag=c["reviewFlag"],
                       pair=p["target"]+" / "+p["competitor"], policy=p["policy"], role=role,
                       direction="forward" if target == x else "reverse" if target == y else "neither",
                       truth=c["english"], a=a, b=b, aName=birds[a]["english"], bName=birds[b]["english"],
                       aScores=ranked.get(a), bScores=ranked.get(b), both=both,
                       groupTop1=c["winnerId"] in (x, y), groupTop10=a in ranked or b in ranked)
            if both:
                rec.update(compare(ranked[a], ranked[b]))
                if not member:
                    rec["agrees"] = None
            observations.append(rec)
    primary = [r for r in observations if r["partition"] in ("correct", "incorrect")]
    misses = [r for r in primary if r["role"] == "miss" and r["both"]]
    good = [r for r in primary if r["role"] == "correct" and r["both"]]
    check(len(misses) == len({r["sha256"] for r in misses}) == 41, "Miss coverage")
    by_pair = []
    for p in pairs:
        group = [r for r in primary if r["pair"] == p["target"]+" / "+p["competitor"]]
        directions = {}
        for d in ("forward", "reverse"):
            sub = [r for r in group if r["direction"] == d]
            directions[d] = dict(n=len(sub), groupTop1=sum(r["groupTop1"] for r in sub),
                                 groupTop10=sum(r["groupTop10"] for r in sub), both=sum(r["both"] for r in sub))
        by_pair.append(dict(**p, misses=stats([r for r in group if r["role"] == "miss" and r["both"]]),
                            correct=stats([r for r in group if r["role"] == "correct" and r["both"]]),
                            bothNegative=sum(r["role"] == "both-negative" for r in group),
                            **directions))
    by_species = []
    for uid, s in species.items():
        photos = [c for c in cases if c["uuid"] == uid and c["group"] == "unflagged"]
        measured = [c for c in photos if c["supported"] >= 2]
        by_species.append(dict(uuid=uid, english=s["englishName"], representation=s["representation"],
                               photos=len(photos), correct=s["correctTop1"], scopes=[v["scope"] for v in s["variants"]],
                               v08=uid in old["rows"], policy=s["diagnosticProbePolicy"], comparable=len(measured),
                               misses=stats([r for r in misses if r["a"] == uid]),
                               correctControls=stats([r for r in good if r["a"] == uid]),
                               **{k+"FirstIncludingTies": sum(c["scores"][uid][k+"Rank"] == 1 for c in measured)
                                  for k in ("maximum", "mean")}))
    summary = dict(coverage=Counter(c["supported"] for c in cases), promptRows=Counter(r["dataset"] for r in prompts),
                   partitions=Counter(c["partition"] for c in cases), misses=stats(misses), correct=stats(good),
                   bothNegative=sum(r["role"] == "both-negative" for r in primary),
                   untested=[r["english"] for r in by_species if not r["photos"]])
    for label, group in [("miss", misses), ("control", good)]:
        summary[label+"ByRepresentation"] = {k: stats([r for r in group if birds[r["a"]]["representation"] == k])
                                              for k in sorted({s["representation"] for s in species.values()})}
        summary[label+"DiagnosticOnly"] = stats([r for r in group if r["policy"] == "diagnostic-probe"])
        summary[label+"RiskPhotos"] = {k: len({r["sha256"] for r in group if (r["delta"][k] or 0) < 0})
                                       for k in METRICS}
        matched = [r["delta"] for r in group if r["delta"]["v08"] is not None]
        summary[label+"Transitions"] = {
            k: dict(gained=sum(d["v08"] < 0 < d[k] for d in matched),
                    lost=sum(d["v08"] > 0 > d[k] for d in matched)) for k in ("maximum", "mean")}
    save("cases.json", cases)
    save("summary.json", summary)
    export("pairs", observations)
    export("byPair", by_pair)
    export("bySpecies", by_species)
    export("prompt-scores", prompts)
    export("missing-coverage", missing)
    print(summary["misses"], summary["correct"])


if __name__ == "__main__":
    evaluate()
