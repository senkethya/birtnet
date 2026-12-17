"""V05 offline text probes and frozen file-level evaluation inputs."""
import json
import re
import sys
from pathlib import Path

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
from a01 import read, save
from a03 import SPLIT, SPLIT_ID, stage
from a03_five import frozen
from a03_ui import encode
from a04_cascade import SOURCE, PIN
from a06_editor import BASE, MASTER, OUTPUTS, PRIVATE, a02, changes, digest, prepare, require, torch

REVIEW = "cfe4afc3c6f84a3c70432aed3669798ba48d553ea430e65eb920a8d42621e17a"
ASSET = "919970afbf444662f967b68ceec2a490850c39fda09ff0afec002620a5c90c3f"
MAP = Path(__file__).with_name("v05-spans.json")
PAIRS = [
    ("black head", "chestnut-brown head"),
    ("blue wings", "reddish-brown wings"),
    ("green back", "blue back"),
    ("broad pink bill", "long pointed red bill"),
    ("barred belly", "plain belly"),
    ("red bill", "dark bill"),
    ("barred wings", "plain wings"),
    ("black eye stripe", "plain face"),
]


def attributes(entry, spans):
    # Zero-based, end-exclusive word ranges in the pinned appearance text.
    for appearance, items in spans.items():
        words = re.findall("[a-z-]+,?", " ".join(entry[appearance]).lower())
        for item in items:
            tags, ranges = item.split(":")
            parts = []
            for span in ranges.split(","):
                start, end = map(int, span.split("-"))
                require(0 <= start < end <= len(words), "Bad span")
                parts.extend(words[start:end])
            phrase = " ".join(parts).rstrip(",")
            yield dict(appearance=appearance, feature=tags[-1], region=tags[0] if len(tags) > 1 else None,
                       text=phrase, span=item)


def inputs(source):
    require(digest(source) == REVIEW and digest(SPLIT) == SPLIT_ID and digest(SOURCE) == PIN, "Frozen input changed")
    version = "V02-" + REVIEW[:16]
    file = PRIVATE / (version + ".json")
    require(digest(file) == ASSET, "Unexpected V02 asset")
    pkg = json.loads(read(file)["payload"])
    seed, birds, eligible = prepare()
    backup = read(source)
    edits = changes(backup, seed, birds, eligible)
    entries = {e["id"]: e for e in backup["entries"] if e["status"] == "approved" and e["id"] in eligible}
    with np.load(BASE) as base:
        baseline = {key: encode(v[0]) for key, v in base.items()}
    update = {r["id"]: r["characteristic"] for r in pkg["rows"]}
    require(pkg["source"] == REVIEW and pkg["revision"] == a02.identify.REVISION and
            update.keys() == {e["id"] for e in edits}, "Incompatible overlay")
    baseline.update(update)
    spans = read(MAP)
    require(entries.keys() == baseline.keys() == spans.keys(), "Coverage mismatch")
    rows = {key: list(attributes(entry, spans[key])) for key, entry in entries.items()}
    return rows, baseline, version


def cases(baseline):
    selection = frozen()
    refs = [p for group in selection["references"].values() for p in group["photos"]]
    _, names, records, images, _, _ = stage.inputs()
    cache = {r["sha256"]: (r["expected_id"], v) for r, v in zip(records, images, strict=True)}
    master = read(MASTER)
    family = {r["id"]: r["familyId"] for r in master["genera"]}
    families = {r["id"]: family[r["genusId"]] for r in master["species"] if r["id"] in baseline}
    groups = read(SOURCE)["populations"]
    require([r["sha256"] for r in groups["A"]] == selection["queries"], "Query drift")
    result = []
    for role, rows in [("held", groups["A"]), ("control", groups["B"]), ("reference", refs)]:
        for row in rows:
            key = row.get("target", row.get("id"))
            h = row["sha256"]
            identity, vector = cache[h]
            require(identity == key, "Wrong photo identity")
            result.append(dict(role=role, index=row["index"], target=key, sha256=h,
                               image=encode(vector) if key in baseline else None))
    require(len({r["sha256"] for r in result}) == len(result) == 190, "Split overlap")
    return dict(names={k: names[k] for k in baseline}, families=families, cases=result, baseline=baseline)


@torch.inference_mode()
def run(source, name):
    out = OUTPUTS / "v05" / name
    require(name.replace("-", "").isalnum() and not out.exists(), "Use a fresh run name")
    rows, baseline, version = inputs(source)
    data = cases(baseline)
    phrases = sorted({a["text"] for items in rows.values() for a in items} | {s for pair in PAIRS for s in pair})
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    prompts = [f"A photo of a bird. {s}." for s in phrases]
    lengths = []
    for text in prompts:
        ids = [tokenizer.sot_token_id, *tokenizer.encode(text), tokenizer.eot_token_id]
        require(len(ids) <= tokenizer.context_length and tokenizer([text])[0].tolist()[:len(ids)] == ids,
                "Truncated prompt")
        lengths.append(len(ids))
    vectors = a02.encoder()(prompts).numpy()
    package = dict(version=version, asset=ASSET, review=REVIEW, mapping=digest(MAP), rows=rows, pairs=PAIRS,
                   vectors={s: encode(v) for s, v in zip(phrases, vectors, strict=True)},
                   context=tokenizer.context_length, tokens=dict(zip(phrases, lengths, strict=True)))
    out.mkdir(parents=True)
    save(out / "inputs.json", data)
    path = out / "v05.json"
    save(path, package)
    print(len(rows), len(prompts), min(lengths), max(lengths), tokenizer.context_length, path.stat().st_size, digest(path))


if __name__ == "__main__":
    run(Path(sys.argv[1]), sys.argv[2])
