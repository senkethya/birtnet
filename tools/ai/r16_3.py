"""R16.3. Family-restricted diagnostics from frozen features, no global replay."""
import csv
import json
from collections import Counter
from statistics import mean

import numpy as np

from r16_2 import BASE, INPUT, PIN, ROOT, check, csv_rows, digest, lengths, ranking, read, scores, sha, table, vector

OUT = BASE.parent / "r16.3"
A = BASE.parent / "r16.2"
BASES = {
    "Blue Pitta": ["N1"], "Bar-bellied Pitta": ["N1"],
    "Gray-headed Woodpecker": ["N1", "N2-common"],
    "Collared Owlet": ["N1", "N2-historical"],
}


def inputs():
    spec = read(INPUT)
    draft = ROOT / "C-V10.0-diagnostic-patch-42.json"
    for path, pin in [
        (INPUT, PIN), (draft, "c2daee07c6f7a9f3bc40e77b94df0fd28e68f1ee9ae3e1a308b1ebf510d5a6d3"),
        (A / "cases.csv", "9832fec4bf7bb20f63142ce3cc6427dd3bfa730a3c1bed27d10e5554914f6f50"),
        (A / "prompt-provenance.json", "2eafd6c7f1ec0c9d8debf40661fa3a48fd9cbe47f9acf771d2cf60898fdd7366"),
        (A / "phase-a.npy", "2e2920bd644dfe74388c386e06a61562cf65a628a8d57dfd36618c44e8c2d98c"),
        (BASE / "manifest.json", "8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983"),
        (BASE / "summary.json", "68ab5824560fb816462d910f6d61fc72a89fed145a07ffc8739ce7a575c2e5a2")]:
        check(digest(path) == pin, path.name)
    for file in ("manifest.json", "summary.json"):
        for name, pin in read(BASE / file)["sha256"].items():
            check(digest(BASE / name) == pin, name)
    meta = [r for r in read(A / "prompt-provenance.json")["vectors"] if r["text"]]
    cached = {}
    for r, v in zip(meta, np.load(A / "phase-a.npy", allow_pickle=False), strict=True):
        check(r["sha256"] == sha(v.tobytes()), r["arm"])
        cached[r["target"], r["arm"]] = (r, v)
    plans = []
    for s in spec["species"]:
        name, uid = s["english"], s["uuid"]
        if name not in BASES:
            continue
        if name == "Gray-headed Woodpecker":
            src = next(x for x in read(draft)["species"] if x["speciesId"] == uid)
            clause = ", with grey neck, dark moustache stripe and grey-green underparts."
            scope = "Shared adult traits condensed from both C-V10 drafts"
        else:
            src = next(a for a in s["arms"] if a["id"] == "N3-anatomy")
            prefix = s["baselinePrompt"][:-1]
            check(src["text"].startswith(prefix + ", with "), name)
            clause = src["text"][len(prefix):]
            scope = src["appearanceScope"]
        for arm in BASES[name]:
            r, v = cached[uid, arm]
            text = r["text"][:-1] + clause
            if arm == "N1" and "text" in src:
                check(text == src["text"], name)
            plans.append((dict(target=name, uuid=uid, base=arm, bn0=r["text"], bn1=text,
                               scope=scope, sources=src["sourceUrls"], bHash=s["baselineVectorSha256"],
                               bn0Hash=r["sha256"], bn0Tokens=r["tokens"]), v))
    check(len(plans) == 6, "Unexpected bases")
    return plans


def extensions(plans):
    import identify
    from identify import torch, open_clip
    manifest = read(BASE / "manifest.json")
    check(identify.REVISION == manifest["revision"], "Checkpoint")
    source = f"local-dir:{identify.MODEL_DIR}"
    tokenizer = open_clip.get_tokenizer(source)
    texts = [p["bn1"] for p, _ in plans]
    counts = lengths(tokenizer, texts)
    check(torch.equal(tokenizer(texts), open_clip.get_tokenizer("ViT-L-14")(texts)), "Tokenizer")
    key = sha((manifest["revision"] + repr(texts) + "CUDA-FP32").encode())
    cache = OUT / (key + ".npy")
    if not cache.exists():
        identify.verify_model(identify.MODEL_DIR)
        model = open_clip.create_model(source, device="cuda", precision="fp32", require_pretrained=True).eval()
        with torch.inference_mode():
            features = model.encode_text(tokenizer(texts).cuda()).reshape(len(texts), 1, 768)
            avg = torch.nn.functional.normalize(features, dim=2).mean(dim=1)
            encoded = (avg / avg.norm(dim=1, keepdim=True)).cpu().numpy()
        np.save(cache, encoded)
    values = np.load(cache, allow_pickle=False)
    check(values.shape == (6, 768) and values.dtype == np.float32 and
          np.allclose(np.linalg.norm(values, axis=1), 1, rtol=0, atol=1e-6), "Extension vectors")
    for (p, _), n, v in zip(plans, counts, values, strict=True):
        p.update(bn1Tokens=n, bn1Hash=sha(v.tobytes()))
    return values


def change(truth, target, before, after):
    if before == after:
        return "unchanged"
    if after == truth:
        return "target recovered" if truth == target else "competitor recovered"
    if before == truth:
        return "target lost" if truth == target else "competitor regressed"
    return "wrong to wrong"


def summarize(group):
    result = dict(n=len(group))
    for label in ("B", "BN0", "BN1"):
        result[label+"Hits"] = sum(r[label+"Winner"] == r["truth"] for r in group)
        result[label+"Mean"] = mean(r[label] for r in group)
    for label in ("B", "BN0"):
        result["vs"+label] = Counter(r["vs"+label] for r in group)
    result["meanExtensionDelta"] = mean(r["BN1minusBN0"] for r in group)
    return result


def run():
    OUT.mkdir(exist_ok=True)
    plans = inputs()
    manifest = read(BASE / "manifest.json")
    image_path = BASE.parent / "r14/private/images.json"
    check(digest(image_path) == manifest["evaluation"]["images"], "Image cache")
    raw = {r["sha256"]: r["O"] for r in read(image_path)}
    birds = {r["uuid"]: r for r in table("bySpecies.csv")}
    frozen = table("cases.csv")
    baseline = read(BASE / "baseline.json")["rows"]
    vectors = np.fromfile(BASE / "baseline.f32", "<f4").reshape(711, 768)
    phase = {(r["target"], r["arm"], r["sha256"]): r for r in csv_rows(A / "cases.csv")}
    records, summaries = [], []
    for (p, local), extended in zip(plans, extensions(plans), strict=True):
        uid = p["uuid"]
        family = birds[uid]["family"]
        indices = [i for i, r in enumerate(baseline) if r["policy"] == "verifiedRecorded"
                   and birds[r["id"]]["family"] == family]
        ids = [baseline[i]["id"] for i in indices]
        names = [birds[u]["english"] for u in ids]
        j = ids.index(uid)
        check(sha(vectors[indices[j]].tobytes()) == p["bHash"], uid)
        photos = [c for c in frozen if c["uuid"] in ids and c["group"] == "unflagged"]
        images = np.stack([vector(raw[c["sha256"]]) for c in photos])
        original = scores(images, vectors[indices])
        group = []
        for i, c in enumerate(photos):
            ref = phase[uid, p["base"], c["sha256"]]
            check(original[i, j] == float(ref["N0CandidateCosine"]), "B drift")
            top = json.loads(c["top20"])
            global_other = next(x for x in top if x["id"] != c["uuid"])
            rivals = [x for x in top if x["id"] in ids and x["id"] != c["uuid"]]
            rival = max((k for k in range(len(ids)) if ids[k] != c["uuid"]), key=lambda k: original[i, k])
            if rivals:
                check(ids[rival] == rivals[0]["id"] and original[i, rival] == rivals[0]["cosine"], "Rival drift")
            fixed = max((k for k in range(len(ids)) if k != j), key=lambda k: original[i, k])
            group.append(dict(**p, family=family, candidates=len(ids), sha256=c["sha256"], photo=c["photo"],
                              truth=c["english"], truthId=c["uuid"], globalRival=global_other["english"],
                              globalRivalCosine=global_other["cosine"], familyRival=names[rival],
                              familyRivalCosine=float(original[i, rival]), rivalInFrozenTop20=bool(rivals),
                              fixedOpponent=names[fixed], fixedCosine=float(original[i, fixed])))
        for label, v in (("B", None), ("BN0", local), ("BN1", extended)):
            values = original.copy()
            if v is not None:
                values[:, j] = scores(images, v[None, :])[:, 0]
            other = np.arange(len(ids)) != j
            check(values[:, other].tobytes() == original[:, other].tobytes(), "Competitor drift")
            winners, ranks = ranking(values)
            for i, r in enumerate(group):
                r[label] = float(values[i, j])
                r[label+"Rank"] = int(ranks[i, j])
                r[label+"Winner"] = names[winners[i]]
                r[label+"TruthRank"] = int(ranks[i, ids.index(r["truthId"])])
                r[label+"Margin"] = r[label] - r["fixedCosine"]
        for r in group:
            check(r["BN0"] == float(phase[uid, p["base"], r["sha256"]]["candidateCosine"]), "BN0 drift")
            r.update(BN0minusB=r["BN0"]-r["B"], BN1minusB=r["BN1"]-r["B"], BN1minusBN0=r["BN1"]-r["BN0"])
            for label in ("B", "BN0"):
                r["vs"+label] = change(r["truth"], p["target"], r[label+"Winner"], r["BN1Winner"])
        own = [r for r in group if r["truthId"] == uid]
        rivals = Counter(r["familyRival"] for r in own)
        controls = [r for r in group if r["truthId"] != uid]
        summaries.append(dict(**p, family=family, members=names, rivals=rivals,
                              missing=[n for n in rivals if not any(r["truth"] == n for r in controls)],
                              targetPhotos=summarize(own), controls=summarize(controls),
                              byTruth={n: summarize([r for r in group if r["truth"] == n])
                                       for n in sorted({r["truth"] for r in group})}))
        records.extend(group)
    check(len(records) == 158 and len({r["sha256"] for r in records}) == 79, "Photo coverage")
    with (OUT / "cases.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=records[0])
        writer.writeheader()
        writer.writerows(records)
    (OUT / "summary.json").write_text(json.dumps(dict(model=manifest["revision"], imageCache=digest(image_path),
        phaseA=digest(A / "phase-a.npy"), runs=summaries), ensure_ascii=False, indent=2, allow_nan=False), encoding="utf8")
    for s in summaries:
        print(s["target"], s["base"], s["targetPhotos"], s["controls"]["vsBN0"], s["missing"])


if __name__ == "__main__":
    run()
