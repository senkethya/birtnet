"""V05.3 local stdin text encoder and frozen prompt comparison."""
import json
import sys
from pathlib import Path

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import a02
from a03_ui import encode
from v05_controlled import ROOT, frozen, vector

SETS = Path(__file__).resolve().parents[2] / "src/app/promptSets.json"


@a02.torch.inference_mode()
def independent(lines, tokenizer, encoder):
    if not isinstance(lines, list) or not 1 <= len(lines) <= 64:
        raise ValueError("Expected 1–64 prompts")
    rows, valid = [], []
    for text in lines:
        if not isinstance(text, str) or not text.strip() or len(text) > 2048:
            raise ValueError("Invalid prompt")
        ids = [tokenizer.sot_token_id, *tokenizer.encode(text), tokenizer.eot_token_id]
        row = dict(tokens=len(ids), vector=None)
        rows.append(row)
        if len(ids) <= tokenizer.context_length:
            if tokenizer([text])[0].tolist()[:len(ids)] != ids:
                raise ValueError("Token mismatch")
            valid.append(text)
    if valid:
        vectors = iter(encoder(valid).numpy())
        for row in rows:
            if row["tokens"] <= tokenizer.context_length:
                row["vector"] = encode(next(vectors))
    return dict(revision=a02.identify.REVISION, context=tokenizer.context_length, rows=rows)


def evaluate(name, tokenizer, encoder):
    if not name.replace("-", "").isalnum():
        raise ValueError("Choose a fresh run name")
    prompts = {key + str(i): line for key, lines in json.loads(SETS.read_text(encoding="utf8")).items()
               for i, line in enumerate(lines, 1)}
    batch = independent(list(prompts.values()), tokenizer, encoder)
    text = {key: vector(row["vector"]) for key, row in zip(prompts, batch["rows"], strict=True)}
    single = independent([prompts["F1"]], tokenizer, encoder)
    delta = float(np.max(np.abs(vector(single["rows"][0]["vector"]) - text["F1"])))
    if delta > 1e-5:
        raise ValueError("Independent encoding mismatch")
    # Cross-check against the frozen V05 vectors produced with the same V02 encoder.
    audit = frozen("v05")
    phrase = "green back"
    check = independent([f"A photo of a bird. {phrase}."], tokenizer, encoder)
    drift = float(np.max(np.abs(vector(check["rows"][0]["vector"]) - vector(audit["vectors"][phrase]))))
    if drift > 1e-5:
        raise ValueError("Cached text embedding mismatch")
    # Original review, never use an inferred sex label to select an appearance.
    review = json.loads((ROOT / "ai-a02-1/review-1.json").read_text(encoding="utf8"))
    male = next(row["male"] for row in review if row["id"] == "d4ee1126-7fb5-4c7b-8b6e-9c8c03cff96e"
                and row["status"] == "approved")
    samples = [62, 63, 64, 71, 69, 52, 59, 74, 7, 35, 20, 18]
    data = frozen("inputs")
    cases = {c["index"]: c for c in data["cases"] if c["role"] != "control"}
    scores = {}
    for i in samples:
        image = vector(cases[i]["image"])
        scores[i] = {key: float(image @ v) for key, v in text.items()}
    result = dict(revision=batch["revision"], context=batch["context"], delta=delta, drift=drift,
                  reviewTokens=len(tokenizer.encode(" ".join(male))) + 2,
                  tokens={k: r["tokens"] for k, r in zip(prompts, batch["rows"], strict=True)},
                  prompts=prompts, scores=scores, photos={i: cases[i]["sha256"] for i in samples})
    path = ROOT / "v05-3/private" / (name + ".json")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf8") as stream:
        json.dump(result, stream, indent=2, allow_nan=False)
    print(path, result["tokens"], drift, delta, result["reviewTokens"])


if __name__ == "__main__":
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    encoder = a02.encoder()
    if len(sys.argv) == 2:
        evaluate(sys.argv[1], tokenizer, encoder)
    else:
        for line in sys.stdin:
            try:
                result = independent(json.loads(line), tokenizer, encoder)
            except (ValueError, TypeError):
                result = {"error": "Invalid prompts"}
            print(json.dumps(result), flush=True)
