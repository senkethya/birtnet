"""AI-A02.5: vary only the text representation in the fixed Top-10 replay."""
import argparse
import sys
from statistics import mean

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import torch

import a02
import a02_rerank as stage
from a01 import quant, read, save, sha256
from a02_images import ROOT
from species_embeddings import require

WEIGHTS = (.25, .50, .75)


def combine(lines, tokenizer):
    """Greedily pack consecutive whole sentences within one appearance group."""
    chunks = []
    for sentence in lines:
        require(len(tokenizer.encode(sentence)) + 2 <= tokenizer.context_length, "Oversize sentence")
        joined = chunks[-1] + " " + sentence if chunks else sentence
        if chunks and len(tokenizer.encode(joined)) + 2 <= tokenizer.context_length:
            chunks[-1] = joined
        else:
            chunks.append(sentence)
    require(" ".join(chunks) == " ".join(lines), "Description changed")
    return chunks


def variants(pooled):
    encode = a02.encoder()
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    vectors = {"V01": {key: v[None] for key, v in pooled.items()}, "V02": {}, "V03": {}, "V04": {}}
    audit = []
    for entry in read(ROOT / "review-1.json"):
        key = entry["id"]
        combined = dict(entry)
        for group in a02.GROUPS:
            lines = entry[group]
            chunks = combined[group] = combine(lines, tokenizer)
            for chunk in chunks:
                tokens = tokenizer.encode(chunk)
                actual = tokenizer([chunk])[0].tolist()
                expected = [tokenizer.sot_token_id, *tokens, tokenizer.eot_token_id]
                require(actual[:len(expected)] == expected, "Tokenizer truncated description")
                audit.append(dict(id=key, group=group, text=chunk, tokens=len(expected)))
        taxonomy = torch.zeros(768)  # weight 1 requests pure traits, never a vector blend
        for version, source in (("V02", combined), ("V03", entry), ("V04", entry)):
            _, values = a02.prototypes(source, taxonomy, encode, version == "V03", version == "V04", 1)
            require(np.allclose(np.linalg.norm(values, axis=1), 1, atol=1e-6), "Non-unit prototype")
            vectors[version][key] = values.astype(np.float64)
        average = vectors["V04"][key].mean(axis=0)
        require(average @ pooled[key] / np.linalg.norm(average) > .99999, "Pooled control drift")
    return vectors, audit


def similarity(image, prototypes):
    return float((prototypes @ image).max())


def compare(ids, records, images, scores, vectors):
    cases = []
    for row, image, values in zip(records, images, scores, strict=True):
        tax = dict(zip(ids, values.tolist()))
        order = sorted(ids, key=tax.get, reverse=True)
        initial, target = order[:10], row["expected_id"]
        rank = order.index(target) + 1
        require(rank == row["correct_rank"] and initial[:5] == [p["id"] for p in row["top_five"]],
                "Taxonomy baseline changed")
        for version, prototypes in vectors.items():
            traits = {key: similarity(image, prototypes[key]) for key in initial if key in prototypes}
            # Diagnostic only, including retrieval misses. Never passed to rerank.
            diagnostic = similarity(image, prototypes[target]) if target in prototypes else None
            for weight in WEIGHTS:
                final = stage.rerank(initial, tax, traits, weight)
                cases.append(dict(version=version, weight=weight, k=10, sha256=row["sha256"],
                                  expected=target, split=row["split"], rank=rank, initial=initial,
                                  final=final, after=final.index(target)+1 if rank <= 10 else rank,
                                  traits=traits, targetCosine=diagnostic))
    return cases


def summarize(cases, names, covered):
    summary = []
    for version, weight in dict.fromkeys((r["version"], r["weight"]) for r in cases):
        rows = [r for r in cases if (r["version"], r["weight"]) == (version, weight)]
        groups = {"six": [r for r in rows if r["expected"] in covered],
                  "other": [r for r in rows if r["expected"] not in covered]}
        for key in covered:
            groups[names[key]] = [r for r in rows if r["expected"] == key]
        for group, subset in groups.items():
            cosines = [r["targetCosine"] for r in subset if r["targetCosine"] is not None]
            summary.append(dict(version=version, weight=weight, group=group,
                                meanCosine=mean(cosines) if cosines else None,
                                **stage.summarize(subset, names)))
    return summary


@torch.inference_mode()
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run")
    name = parser.parse_args().run
    out = quant.OUTPUTS / "ai-a02-5" / name
    require(name.replace("-", "").isalnum() and not out.exists(), "Choose a fresh run name")
    ids, names, records, images, scores, pooled = stage.inputs()
    vectors, audit = variants(pooled)
    cases = compare(ids, records, images, scores, vectors)
    previous = read(quant.OUTPUTS / "ai-a02-4/verified/cases.json")["cases"]
    control = {(r["sha256"], r["weight"]): r for r in previous if r["k"] == 10}
    for r in cases:
        old = control[r["sha256"], r["weight"]]
        require(r["initial"] == old["initial"] and r["expected"] == old["expected"], "Shortlist drift")
        if r["version"] == "V01":
            require(r["final"] == old["final"], "Pooled replay mismatch")
    require(not attempts, "Network attempt")
    out.mkdir(parents=True)
    save(out / "summary.json", summarize(cases, names, pooled))
    save(out / "cases.json", dict(names=names, cases=cases))
    save(out / "audit.json", dict(review=sha256(ROOT / "review-1.json"), combined=audit))
    for version, table in vectors.items():
        np.savez(out / (version + ".npz"), **table)
    print(len(cases), "replays,", len(audit), "combined prompts, maximum tokens",
          max(item["tokens"] for item in audit))


if __name__ == "__main__":
    main()
