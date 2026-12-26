"""R16.2 Phase A. Offline, isolated substitutions in the frozen recorded population."""
import csv
import json
from collections import Counter
from importlib.metadata import version
from pathlib import Path

import numpy as np

from r16 import BASE, ROOT, check, digest, read, replay, table, vector
from r15_3 import COMMIT, lengths, prompts, sha

OUT = BASE.parent / "r16.2"
INPUT = ROOT / "R16.2-native-prompt-experiments.json"
PIN = "4a7d8c91f2f7dd32af0e7e5ab13fab714cb8e04925de45360d131e524bd30e53"
KS = (1, 3, 5, 10)


def save(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2), encoding="utf8")


def csv_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def export(name, data):
    with (OUT / name).open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(data[0]))
        writer.writeheader()
        for row in data:
            writer.writerow({k: json.dumps(v, ensure_ascii=False) if isinstance(v, dict) else v
                             for k, v in row.items()})


def validate(manifest, ids, matrix):
    check(digest(INPUT) == PIN, "Experiment file changed")
    spec = read(INPUT)
    check(spec["model"] == manifest["revision"] and spec["tree"] == manifest["tree"]
          and spec["generator"] == COMMIT == manifest["generated"]["generator"], "Revision mismatch")
    folder = BASE.parent / "r16.1"
    for file, pin in spec["inputHashes"].items():
        check(digest(folder / file) == pin, file)
    controls = [r for r in csv_rows(folder / "reproduction-controls.csv") if r["uuid"]]
    check(len(controls) == 39 and all(float(r["cosine"]) < .99999 for r in controls), "R16.1 controls")
    native = {r["uuid"]: r for r in csv_rows(folder / "native-representations.csv")}
    birds = {r["uuid"]: r for r in table("bySpecies.csv")}
    targets = spec["species"]
    for s in targets:
        uid = s["uuid"]
        r = native[uid]
        check(uid in ids and all(s[k] == r[k] for k in ("english", "scientific", "representation"))
              and str(s["publishedIndex"] or "") == r["publishedIndex"]
              and sha(matrix[ids.index(uid)].tobytes()) == s["baselineVectorSha256"] == r["vectorSha256"]
              and s["nativeInputLineage"] == json.loads(r["inputLineage"])
              and s["nativeInputCommon"] == r["inputCommon"]
              and s["catalogueLineage"] == json.loads(r["catalogueLineage"])
              and s["baselinePrompt"] == r["prompt"] == prompts([s["nativeInputLineage"], r["inputCommon"]])[0]
              and s["baselinePromptStatus"] == r["promptStatus"]
              and s["baselinePromptTokens"] == int(r["tokens"])
              and s["publishedVsReconstructed"] == (float(r["publishedVsReconstructed"]) if r["publishedVsReconstructed"] else None)
              and all(s["primary"+k.title()] == int(r[k]) for k in ("photos", "correct", "errors")), uid)
        for c in s["competingSpecies"]:
            b = birds[c["uuid"]]
            check(c["english"] == b["english"] and c["positivePhotos"] == int(b["photos"])
                  and c["misses"] == json.loads(r["lostTo"])[c["english"]], c["english"])
        arms = [a for a in s["arms"] if a["phase"] == "A"]
        check(arms[0]["id"] == "N1" and arms[0]["text"] == r["prompt"]
              and all(a["id"].startswith("N2-") for a in arms[1:]), uid)
        s["arms"] = arms
    texts = [a["text"] for s in targets for a in s["arms"]]
    check(len({s["uuid"] for s in targets}) == 10 and sum(s["primaryErrors"] for s in targets) == 23
          and len(set(texts)) == len(texts) == 21, "Phase A population")
    return spec, texts


def encode(spec, texts, manifest):
    import identify
    from identify import torch, open_clip
    path = OUT / "phase-a.npy"
    cache = OUT / "phase-a.json"
    source = f"local-dir:{identify.MODEL_DIR}"
    expected = manifest["generated"]["dependencies"]
    check(identify.REVISION == spec["model"] and all(version(k) == expected[k] for k in ("torch", "open_clip_torch")),
          "Encoder environment")
    tokenizer = open_clip.get_tokenizer(source)
    tokens = lengths(tokenizer, texts)
    check(torch.equal(tokenizer(texts), open_clip.get_tokenizer("ViT-L-14")(texts)), "Tokenizer mismatch")
    if cache.exists():
        meta = read(cache)
        check(meta["input"] == PIN and meta["digest"] == digest(path) and meta["tokens"] == tokens, "Stale cache")
        values = np.load(path, allow_pickle=False)
    else:
        folder = BASE.parent / "r15.3"
        check(digest(folder / "manifest.json") == "1d01325a0d0abfb4f63d47f5a36dd1be7f63a8033c89cd0af36abad7a8c1952a"
              and digest(folder / "embedding-provenance.json") == "2f69934e0802701e43e301bbe5247ed180769c68f00a53c66e2c45b32e257e4b",
              "R15.3 provenance")
        prior = read(folder / "manifest.json")
        check(prior["precision"] == "fp32" and prior["checkpoint"] == manifest["generated"]["checkpoint"]
              and digest(folder / "extension.f32") == prior["extensionSha256"], "R15.3 cache")
        old = np.fromfile(folder / "extension.f32", "<f4").reshape(-1, 768)
        reused = {}
        for row in read(folder / "embedding-provenance.json"):
            if row["prompts"] and row["prompts"][0] in texts:
                text, = row["prompts"]
                v = old[row["offset"]]
                check(row["model"] == spec["model"] and row["generator"] == COMMIT
                      and row["sha256"] == sha(v.tobytes()) and row["tokens"] == tokens[texts.index(text)], text)
                reused[text] = v
        fresh = [t for t in texts if t not in reused]
        check(len(fresh) == 19, "Unexpected reuse")
        identify.verify_model(identify.MODEL_DIR)
        model = open_clip.create_model(source, device="cuda", precision="fp32", require_pretrained=True).eval()
        with torch.inference_mode():
            features = model.encode_text(tokenizer(fresh).cuda()).reshape(len(fresh), 1, 768)
            avg = torch.nn.functional.normalize(features, dim=2).mean(dim=1)
            encoded = (avg / avg.norm(dim=1, keepdim=True)).cpu().numpy()
        lookup = dict(zip(fresh, encoded, strict=True)) | reused
        values = np.stack([lookup[t] for t in texts])
        np.save(path, values)
        meta = dict(input=PIN, digest=digest(path), tokens=tokens, reused=list(reused))
        save(cache.name, meta)
    check(values.shape == (21, 768) and values.dtype == np.float32
          and np.allclose(np.linalg.norm(values, axis=1), 1, atol=1e-6, rtol=0), "Text vectors")
    return dict(zip(texts, values, strict=True)), meta


def scores(images, matrix):
    # Preserve the left-to-right double accumulation used by rankCandidates.
    return np.stack([np.cumsum(matrix * x, axis=1)[:, -1] for x in images])


def substitute(images, matrix, original, col, replacement):
    isolated = matrix.copy()
    isolated[col] = replacement
    result = original.copy()
    result[:, col] = scores(images, isolated[col:col+1])[:, 0]
    other = np.arange(len(matrix)) != col
    check(isolated[other].tobytes() == matrix[other].tobytes()
          and result[:, other].tobytes() == original[:, other].tobytes(), "Non-target changed")
    return result


def ranking(values):
    order = np.argsort(-values, axis=1, kind="stable")
    return order[:, 0], np.argsort(order, axis=1) + 1


def prepare():
    cases, raw, manifest, checks = replay()
    rows = read(BASE / "baseline.json")["rows"]
    keep = [i for i, r in enumerate(rows) if r["policy"] == "verifiedRecorded"]
    ids = [rows[i]["id"] for i in keep]
    matrix = np.fromfile(BASE / "baseline.f32", "<f4").reshape(711, 768)[keep]
    spec, texts = validate(manifest, ids, matrix)
    images = np.stack([vector(raw[c["sha256"]]) for c in cases])
    original = scores(images, matrix)
    for c, values in zip(cases, original, strict=True):
        order = np.argsort(-values, kind="stable")
        check([[ids[i], values[i]] for i in order[:10]] == c["top10"], "N0 replay")
    checks.update(fullScores=original.size, scoreSha256=sha(original.tobytes()), imageCache=manifest["evaluation"]["images"])
    OUT.mkdir(exist_ok=True)
    vectors, meta = encode(spec, texts, manifest)
    return cases, ids, matrix, spec, images, original, checks, vectors, meta


def compare(row, ref):
    if row["winner"] == ref["winner"]:
        return "same"
    if not row["truthRank"]:
        return "unscored"
    if row["truthRank"] == 1:
        return "recovered"
    return "displaced" if ref["truthRank"] == 1 else "wrongToWrong"


def describe(values, cases, ids, col):
    winners, ranks = ranking(values)
    positions = {uid: j for j, uid in enumerate(ids)}
    for i, c in enumerate(cases):
        truth = positions.get(c["uuid"])
        yield dict(winner=ids[winners[i]], winningCosine=float(values[i, winners[i]]),
                   candidateRank=int(ranks[i, col]), candidateCosine=float(values[i, col]),
                   truthRank=None if truth is None else int(ranks[i, truth]),
                   truthCosine=None if truth is None else float(values[i, truth]))


def summarize(rows):
    hits = {f"hits{k}": sum(r["truthRank"] <= k for r in rows) for k in KS}
    own = [r for r in rows if r["truth"] == r["target"]]
    result = dict(n=len(rows), **hits, **{f"top{k}": hits[f"hits{k}"]/len(rows) for k in KS},
                  targetPhotos=len(own), targetHits=sum(r["truthRank"] == 1 for r in own),
                  targetRecall=sum(r["truthRank"] == 1 for r in own)/len(own) if own else None,
                  targetLostTo=Counter(r["winnerName"] for r in own if r["truthRank"] != 1),
                  falsePositives=Counter(r["truthName"] for r in rows if r["truth"] != r["target"]
                                         and r["candidateRank"] == 1))
    for ref in ("N0", "N1"):
        for event in ("recovered", "displaced", "wrongToWrong"):
            result[event+ref] = sum(r["vs"+ref] == event for r in rows)
        result["attracted"+ref] = sum(r["truth"] != r["target"] and r["candidateRank"] == 1
                                       and r[ref+"CandidateRank"] != 1 for r in rows)
        result["nonTargetEnteredTop10"+ref] = sum(r["target"] != r["truth"] and
                                                r["candidateRank"] <= 10 < r[ref+"CandidateRank"] for r in rows)
        result["enteredTop10"+ref] = sum(r["candidateRank"] <= 10 < r[ref+"CandidateRank"] for r in rows)
    return result


def cosine(a, b):
    a, b = a.astype(float), b.astype(float)
    return float((a @ b) / (np.linalg.norm(a)*np.linalg.norm(b)))


def evaluate():
    cases, ids, matrix, spec, images, original, checks, vectors, meta = prepare()
    names = {r["uuid"]: r["english"] for r in table("bySpecies.csv")}
    summaries, details, species, provenance = [], [], [], []
    excluded = {k: [] for k in ('flagged', 'unavailable', 'unresolved')}
    for s in spec["species"]:
        uid = s["uuid"]
        j = ids.index(uid)
        base, local = matrix[j], vectors[s["baselinePrompt"]]
        n0 = list(describe(original, cases, ids, j))
        n1 = list(describe(substitute(images, matrix, original, j, local), cases, ids, j))
        controls = {"N0": n0, "N1": n1}
        for arm in [dict(id="N0", text=None, change="frozen")] + s["arms"]:
            text = arm["text"]
            v = vectors[text] if text else base
            key = dict(target=uid, targetName=s["english"], arm=arm["id"], candidates=len(ids))
            info = dict(**key, change=arm["change"], text=text,
                        source=("R15.3" if text in meta["reused"] else "R16.2") if text else s["representation"],
                        tokens=meta["tokens"][list(vectors).index(text)] if text else None,
                        sha256=sha(v.tobytes()), cosineN0=cosine(v, base), cosineN1=cosine(v, local),
                        maxAbsN0=float(np.max(np.abs(v.astype(float)-base))), identicalN0=v.tobytes()==base.tobytes())
            provenance.append(info)
            if arm["id"] == "N1":
                check(info["tokens"] == s["baselinePromptTokens"], uid)
            observed = controls.get(arm["id"])
            if observed is None:
                values = substitute(images, matrix, original, j, v)
                observed = list(describe(values, cases, ids, j))
            arm_rows = []
            for c, r, old, reconstructed in zip(cases, observed, n0, n1, strict=True):
                partition = c["group"]
                if partition == "unflagged":
                    partition = "primary" if r["truthRank"] else "unavailable"
                row = dict(**key, sha256=c["sha256"], partition=partition, reviewFlag=c["reviewFlag"],
                           splitReview=c["splitReview"], truth=c["uuid"], truthName=c["english"],
                           winnerName=names[r["winner"]], **r)
                for label, ref in (("N0", old), ("N1", reconstructed)):
                    row["vs"+label] = compare(r, ref)
                    row[label+"WinnerName"] = names[ref["winner"]]
                    for field, value in ref.items():
                        row[label+field[0].upper()+field[1:]] = value
                arm_rows.append(row)
            details.extend(arm_rows)
            primary = [r for r in arm_rows if r["partition"] == "primary"]
            check(len(primary) == 295, "Eligibility")
            summaries.append(dict(**key, **summarize(primary)))
            for group, entries in excluded.items():
                sub = [r for r in arm_rows if r["partition"] == group]
                entries.append(dict(**key, n=len(sub), changedWinners=sum(r["vsN0"] != "same" for r in sub),
                                    candidateWins=sum(r["candidateRank"] == 1 for r in sub)))
            for truth in sorted({r["truth"] for r in primary}):
                group = [r for r in primary if r["truth"] == truth]
                species.append(dict(**key, truth=truth, truthName=names[truth], **summarize(group),
                                    confusions=Counter(r["winnerName"] for r in group if r["truthRank"] != 1)))
    changes = [r for r in details if any(r["vs"+k] != "same" or r["truthRank"] != r[k+"TruthRank"]
                                       or r["candidateRank"] != r[k+"CandidateRank"] for k in ("N0", "N1"))]
    save("prompt-provenance.json", dict(inputSha256=PIN, experiment=spec, vectors=provenance,
                                        cache=meta, runtime=read(BASE / "manifest.json")["generated"],
                                        controls=dict(published=39, threshold=.99999, passed=0)))
    save("summary.json", dict(baseline=checks, arms=summaries, excluded=excluded))
    for file, data in [("summary.csv", summaries), ("bySpecies.csv", species), ("cases.csv", details),
                       ("changes.csv", changes)]:
        export(file, data)
    print(len(summaries), "arms including controls,", len(details), "case rows,", len(changes), "rank or winner changes")


if __name__ == "__main__":
    evaluate()
