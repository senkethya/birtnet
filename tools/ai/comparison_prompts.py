"""Local, read-only prompt provenance for the development comparison panel."""
import hashlib
import json
import sys
from pathlib import Path

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

from a06_editor import OUTPUTS, a02, combine_checked, digest, read, require
from v05 import REVIEW, inputs

ORIGINAL = "7c59ca352527ae37a2214df01f6540e1af4ca5ccd9101ea8064fb8215a707057"
REFINED = "1fc2aea4f3773ef9be49911d221d7302cb425c96b3cc8bb0544125c1283d58b2"


def build(source):
    require(digest(source) == REVIEW, "Expected the frozen expanded V02 review")
    _, baseline, _ = inputs(source)
    original = {r["id"]: r["descriptions"] for r in read(OUTPUTS / "ai-a03-3/private/vectors.json")["rows"]}
    refined = read(OUTPUTS / "ai-a06-1/run-1/private/kingfishers.json")
    require(refined["review"] == REFINED, "Unexpected refined inputs")
    updates = {r["id"]: r["descriptions"] for r in refined["rows"]}
    owner = {e["id"]: e for e in read(source)["entries"] if e["id"] in baseline}
    require(owner.keys() == baseline.keys(), "Incomplete review")
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    archive = {}
    for revision, rows in [(ORIGINAL, original), (REFINED, original | updates), (REVIEW, owner)]:
        archive[revision] = {}
        for key, row in rows.items():
            # Never expose editor history, notes, source filenames or embeddings.
            descriptions = {g: row.get(g, []) for g in a02.GROUPS}
            _, prompts = combine_checked(descriptions, tokenizer)
            archive[revision][key] = dict(descriptions=descriptions, prompts=prompts)
    raw = json.dumps(archive, sort_keys=True, separators=(",", ":")).encode()
    target = OUTPUTS / "comparison/private/prompts.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists():
        require(target.read_bytes() == raw, "A different archive already exists")
    else:
        with target.open("xb") as stream:
            stream.write(raw)
    print(len(raw), hashlib.sha256(raw).hexdigest())


if __name__ == "__main__":
    build(Path(sys.argv[1]))
