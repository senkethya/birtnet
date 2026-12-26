"""Refresh the R09 inventory privately and encode only missing R10 inputs."""
import json
import sys
from pathlib import Path

from verify_offline import block_network, attempts

if __name__ == "__main__":
    sys.addaudithook(block_network)

import r09
from r09 import v

OUT = v.ROOT / "r10/private"
PRIOR = v.ROOT / "r09/private"
PROMPT = "Monarchidae, Terpsiphone, dark-crested, long-tailed"


def prepare():
    OUT.mkdir(parents=True, exist_ok=True)
    frozen = v.read(PRIOR / "summary.json")["revisions"]
    for name, sha in frozen.items():
        if name.endswith(("queries.json", "encoder.onnx", "birds.json", "cambodia.json",
                          "v08.json", "v07.json", "extra.json", "v07.ts")):
            v.require(v.sha256(Path(name)) == sha, "Changed input " + name)
    old = [q for q in v.read(PRIOR / "queries.json") if q["origin"] == "current"]
    # Redirect R09's inventory and any incremental image writes to this run only.
    r09.OUT = OUT
    _, current = r09.inventory()
    v.require(all(q["original"] and q["original"] == q["target"] and not q["conflict"]
                  for q in current), "Resolve disputed or missing folder labels before scoring")
    unique = {}
    for q in current:
        unique.setdefault(q["sha256"], q)
    previous = {q["sha256"]: q for q in old}
    cached = [dict(q, group="R09") for q in previous.values()]
    # Only pass new files to the encoder. All current paths have already been hashed.
    new = [q for h, q in unique.items() if h not in previous]
    if new:
        r09.prepare(cached, new)
    for h, q in unique.items():
        if h in previous:
            q["image"] = previous[h]["image"]
        v.vector(q["image"])
    info = dict(files=len(current), unique=len(unique), reused=len(unique.keys() & previous.keys()),
                added=len(new), removed=len(previous.keys() - unique.keys()),
                relabelled=sum(q["target"] != previous[h]["target"] for h, q in unique.items() if h in previous))
    print(info, flush=True)
    (OUT / "images.json").write_text(json.dumps(dict(info=info, rows=list(unique.values()))), encoding="utf8")


def encode(text):
    file = OUT / "prompts.json"
    cache = v.read(file) if file.exists() else {}
    if text not in cache:
        tokenizer = v.identify.open_clip.get_tokenizer(f"local-dir:{v.identify.MODEL_DIR}")
        result = v.independent([text], tokenizer, v.a02.encoder())
        row = result["rows"][0]
        v.require(result["context"] == 77 and row["vector"], "Prompt too long")
        cache[text] = dict(**row, revision=result["revision"])
        file.write_text(json.dumps(cache), encoding="utf8")
    print(text, cache[text]["tokens"], "tokens")


if __name__ == "__main__":
    prepare()
    for prompt in sys.argv[1:] or [PROMPT]:
        encode(prompt)
    v.require(not attempts, "Network attempt")
