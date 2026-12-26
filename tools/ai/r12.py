"""R12. Run from repository root with the pinned tools/ai environment."""
import argparse
import hashlib
import json
import os
from collections import defaultdict, Counter
from pathlib import Path
from time import perf_counter

import numpy as np

AI = Path(__file__).resolve().parent
ROOT = AI.parents[1]
OUT = AI / "outputs/r12"
HUB = OUT / "private/hub"
MODEL = "2957b322090f9cb17ae72c71981c7218a28d81e0"
TREE = "5f2dc493b3dc0e544438a04038ab15faa646b749"
FILES = {
    "txt_emb_species.json": "4648928b006f85d83d28e5a27074ca9363465d82e778d708b369c5eaf54b8ef5",
    "txt_emb_species.npy": "c72442de7b0cb7fcb55ab7ca08099d0f42fbd6769efe16ca64c1daa7a8b87db2",
}


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def save(name, data):
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


def verify(path, expected):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != expected:
            raise ValueError(f"Invalid checksum for {path}")


def snapshot(repo, revision):
    root = HUB / repo
    (root / "refs").mkdir(parents=True, exist_ok=True)
    (root / "refs/main").write_text(revision, encoding="ascii")
    path = root / "snapshots" / revision
    path.mkdir(parents=True, exist_ok=True)
    return path


def map_species(names, catalogue):
    index = defaultdict(list)
    for i, (lineage, _) in enumerate(names):
        if lineage[2] == "Aves":
            index[" ".join(lineage[-2:])].append(i)
    synonyms = defaultdict(set)
    disputed = defaultdict(set)
    for h in catalogue["taxonomyHistory"]:
        for target in h["targetIds"]:
            verified = h["relationship"] == "SAME_CONCEPT" and len(h["targetIds"]) == 1
            (synonyms if verified else disputed)[target].add(h["scientificName"])
    report, rows = [], []
    for bird in catalogue["species"]:
        uid, name = bird["id"], bird["scientificName"]
        exact = index.get(name, [])
        old = {r.get("scientificName") for r in bird["legacyReferences"]}
        old.update(r.get("robson", {}).get("scientificName") for r in bird["legacyReferences"] if r.get("robson"))
        possible = sorted((old | disputed[uid] | synonyms[uid]) & index.keys())
        matches = exact or [i for n in possible if n in synonyms[uid] for i in index[n]]
        row = dict(id=uid, scientificName=name)
        if len(matches) == 1 and " ".join(names[matches[0]][0][-2:]) not in disputed[uid]:
            i = matches[0]
            rows.append(dict(**row, index=i, lineage=names[i][0]))
            status = "exact" if exact else "synonym"
        else:
            status = "ambiguous" if possible or exact else "unsupported"
        report.append(dict(**row, status=status, exact=bool(exact), historicHits=possible))
    rows.sort(key=lambda r: r["index"])
    if len({r["index"] for r in rows}) != len(rows) or len({r["id"] for r in report}) != len(report):
        raise ValueError("Unexpected duplicate or incomplete mapping")
    return rows, report


def prepare(download):
    path = snapshot("datasets--imageomics--TreeOfLife-200M", TREE) / "embeddings"
    if download:
        from huggingface_hub import hf_hub_download
        for name in FILES:
            hf_hub_download("imageomics/TreeOfLife-200M", "embeddings/" + name,
                            repo_type="dataset", revision=TREE, cache_dir=HUB)
    verify(path / "txt_emb_species.json", FILES["txt_emb_species.json"])
    rows, report = map_species(read(path / "txt_emb_species.json"), read(ROOT / "data/master/birds.json"))
    if len(report) != 711:
        raise ValueError("Expected the 711-species BirdNet catalogue")
    save("mapping.json", report)
    print(Counter(r["status"] for r in report), flush=True)
    model = snapshot("models--imageomics--bioclip-2", MODEL)
    for name, digest in read(AI / "checksums.json").items():
        if not (model / name).exists():
            os.link(AI / "models" / MODEL / name, model / name)
        verify(model / name, digest)
    verify(path / "txt_emb_species.npy", FILES["txt_emb_species.npy"])
    return rows


def native_checks(classifier, samples):
    """Compare CPU exports on identical official tensors, without changing the upstream classifier."""
    import onnxruntime as ort
    from PIL import Image, ImageOps
    for label, filename in [("fp32", "beta-01d-fp32/bioclip2-image.onnx"),
                            ("int8", "beta-01e-int8/bioclip2-image-int8.onnx")]:
        session = ort.InferenceSession(str(AI / "outputs" / filename), providers=["CPUExecutionProvider"])
        for _, result in samples:
            with Image.open(result["path"]) as source:
                photo = ImageOps.exif_transpose(source).convert("RGB")
            pixels = classifier.preprocess(photo).unsqueeze(0).numpy()
            start = perf_counter()
            features = session.run(None, {"pixels": pixels})[0]
            result[label] = dict(ms=(perf_counter()-start)*1000, features=features[0].tolist())
        del session


def compare(samples, predict, ids):
    import torch
    browser = read(OUT / "private/browser.json")
    for (image, result), wasm in zip(samples, browser, strict=True):
        verify(Path(result["path"]), wasm["sha256"])
        result["wasm"] = wasm
        reference = result["recorded"]
        for key in ("fp32", "int8", "wasm"):
            measurement = result[key]
            tensor = torch.tensor([measurement["features"]], dtype=torch.float32)
            run = predict(tensor)
            run.update(ms=measurement["ms"], ids=ids,
                       cosine=torch.nn.functional.cosine_similarity(image, tensor).item(),
                       maxScoreDelta=max(abs(x-y) for x,y in zip(reference["scores"], run["scores"])),
                       maxProbDelta=max(abs(x-y) for x,y in zip(reference["probabilities"], run["probabilities"])))
            result[key] = run
            print(key, round(run["ms"]), run["cosine"], run["maxScoreDelta"], run["maxProbDelta"],
                  [row["species"] for row in run["species"]])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--global-first", action="store_true")
    parser.add_argument("photos", nargs="*", type=Path)
    parser.add_argument("--compare", action="store_true")
    args = parser.parse_args()
    os.environ["HF_HUB_CACHE"] = str(HUB)
    rows = prepare(args.download)
    os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_CACHE=str(HUB), TORCH_COMPILE_DISABLE="1")
    import torch
    from bioclip import TreeOfLifeClassifier, Rank, BIOCLIP_V2_MODEL_STR
    from PIL import Image, ImageOps
    torch.set_num_threads(6)
    classifier = TreeOfLifeClassifier(model_str=BIOCLIP_V2_MODEL_STR, device="cpu")
    if classifier.get_txt_embeddings().shape != (768, 867455):
        raise ValueError("Unexpected global matrix")
    scale = classifier.model.logit_scale.exp().item()
    region = read(ROOT / "data/occurrence/cambodia.json")
    recorded = set(region["verifiedRecorded"])
    potential = recorded.union(region["potentialListed"], region["potentialOnly"])

    def restrict(selected):
        indices = {row["index"] for row in selected}
        classifier.apply_filter([i in indices for i in range(len(classifier.txt_names))])
        if [n[0] for n in classifier.get_current_txt_names()] != [r["lineage"] for r in selected]:
            raise ValueError("Incorrect TreeOfLife order")

    @torch.no_grad()
    def predict(image):
        matrix = classifier.get_txt_embeddings()
        probs = classifier.create_probabilities(image, matrix)[0]
        result = {r.name.lower(): classifier.format_grouped_probs("sample", probs, r)
                  for r in (Rank.ORDER, Rank.FAMILY, Rank.GENUS)}
        result["species"] = classifier.format_species_probs("sample", probs)
        if len(probs) <= 711:
            result.update(features=image[0].tolist(), probabilities=probs.tolist(),
                          scores=(image @ matrix)[0].tolist())
        return result

    samples = []
    for path in args.photos:
        with Image.open(path) as source:
            photo = ImageOps.exif_transpose(source).convert("RGB")
        start = perf_counter()
        image = classifier.create_image_features([photo])
        samples.append((image, dict(path=str(path.resolve()), seconds=perf_counter()-start)))
    if args.global_first and samples:
        save("private/global.json", predict(samples[0][0]))
    restrict(rows)
    vectors = classifier.get_txt_embeddings().T.contiguous().cpu().numpy()
    vectors.astype("<f4").tofile(OUT / "official.f32")
    save("official.json", dict(model=MODEL, tree=TREE, scale=scale, rows=rows))
    print("scale", scale, "norm range", np.linalg.norm(vectors, axis=1).min(), np.linalg.norm(vectors, axis=1).max())
    for label, ids in [("catalogue", None), ("potential", potential), ("recorded", recorded)]:
        selected = [r for r in rows if ids is None or r["id"] in ids]
        restrict(selected)
        print(label, len(selected))
        for image, result in samples:
            result[label] = predict(image)
            result[label]["ids"] = [r["id"] for r in selected]
    if args.compare:
        native_checks(classifier, samples)
        compare(samples, predict, [r["id"] for r in selected])
    if samples:
        save("private/reference.json", [result for _, result in samples])


if __name__ == "__main__":
    main()
