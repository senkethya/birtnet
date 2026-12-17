"""Build the private V06.1 bundle from the pinned expanded V02 backup."""
import hashlib
import sys
from pathlib import Path

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

from a01 import read, save
from a03_split import OUTPUTS, digest
from a03_ui import encode
from a06_editor import a02, torch, require
from v05 import inputs, ASSET, REVIEW

DATA = Path(__file__).with_name("v06.json")
OUT = OUTPUTS / "v06-1/private"
REGIONS = {
    "head": "bill head crest face crown cheeks ear-tufts nape neck eyes",
    "upper": "back wings upperparts rump",
    "under": "underparts breast chest belly throat bib",
    "tail": "tail legs feet undertail",
    "overall": "body posture plumage",
}
FIELDS = ("colour", "pattern", "length", "width", "shape", "proportion")


def mapping_digest():
    # Git may check out the reviewed JSON with CRLF on Windows.
    return hashlib.sha256(DATA.read_text(encoding="utf8").encode()).hexdigest()


def compact(fact):
    part = fact["part"]
    ending = {"bill": "billed", "head": "headed", "wings": "winged", "back": "backed",
              "tail": "tailed", "legs": "legged", "body": "bodied", "crown": "crowned",
              "breast": "breasted", "belly": "bellied", "throat": "throated"}.get(part, part)
    return "-".join([fact[f] for f in FIELDS if f in fact] + [ending])


def prepare(facts, source):
    atoms = []
    for fact in facts:
        labels = source[fact["appearance"]]
        require(fact["sentences"] and all(1 <= n <= len(labels) for n in fact["sentences"]), "Missing source")
        values = set(fact) - {"part", "appearance", "sentences", "diagnostic"}
        require(values and values <= set(FIELDS) and all(fact[k].strip() for k in values), "Bad characteristic")
        region = next(k for k, parts in REGIONS.items() if fact["part"] in parts.split())
        atoms.append(dict(fact, region=region, scored=fact["appearance"] == "general" and not fact.get("diagnostic", False), prompt=compact(fact)))
    general = [a for a in atoms if a["scored"]]
    require(len(general) == 4, "Expected four general facts")
    groups = {}
    for a in general:
        groups.setdefault(a["region"], []).append(a["prompt"])
    require(sorted(map(len, groups.values())) == [1, 1, 2], "Expected balanced group counts")
    individual = [a["prompt"] for a in general]
    prompts = {"A": [" AND ".join(individual)], "B": [", ".join(individual)], "C": individual,
               "D": [", ".join(v) for v in groups.values()]}
    return dict(atoms=atoms, regions=list(groups), prompts=prompts)


@torch.inference_mode()
def build(source, name):
    require(name.replace("-", "").isalnum(), "Invalid name")
    folder = OUT / name
    require(not folder.exists(), "Use a new run name")
    spec = read(DATA)
    _, baseline, version = inputs(source)
    require(spec["source"] == digest(source) == REVIEW and spec["version"] == "V06.1" and
            spec["species"].keys() == baseline.keys() and len(baseline) == 28, "Changed V02 mapping")
    entries = {e["id"]: e for e in read(source)["entries"]}
    rows, coverage = {}, {}
    for key, facts in spec["species"].items():
        e = entries[key]
        require(e["status"] == "approved" and e["sources"], "Not reviewed")
        rows[key] = prepare(facts, e)
        used = {(a["appearance"], i) for a in facts for i in a["sentences"]}
        require(len(used) == sum(len(e[k]) for k in a02.GROUPS), "Unmapped source")
        coverage[key] = dict(sources=e["sources"], scientificName=e["scientificName"], status=e["status"],
                             used=len(used), total=sum(len(e[k]) for k in a02.GROUPS))
    lines = sorted({p for r in rows.values() for lines in r["prompts"].values() for p in lines}
                   | {a["prompt"] for r in rows.values() for a in r["atoms"]})
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    tokens = {}
    for line in lines:
        ids = [tokenizer.sot_token_id, *tokenizer.encode(line), tokenizer.eot_token_id]
        require(len(ids) <= tokenizer.context_length and tokenizer([line])[0].tolist()[:len(ids)] == ids,
                "Prompt would truncate: " + line)
        tokens[line] = len(ids)
    vectors = a02.encoder()(lines).numpy()
    bundle = dict(version=spec["version"], dataset=mapping_digest(), source=REVIEW, asset=ASSET,
                  control=version, revision=a02.identify.REVISION, rows=rows, tokens=tokens,
                  vectors={k: encode(v) for k, v in zip(lines, vectors, strict=True)})
    folder.mkdir(parents=True)
    save(folder / "coverage.json", coverage)
    save(folder / "v06.json", bundle)
    print(len(lines), min(tokens.values()), max(tokens.values()), digest(folder / "v06.json"))


if __name__ == "__main__":
    build(Path(sys.argv[1]), sys.argv[2])
