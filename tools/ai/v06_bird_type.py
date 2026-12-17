"""V06.3 private, draft bird-type probes against the frozen anatomy control."""
import sys
from pathlib import Path

from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

from a06_editor import MASTER, REGION
from v06_encode import OUT, REVIEW, a02, digest, encode, mapping_digest, read, require, save, torch
from v06_evaluate import PIN, combine, representations, run

BUNDLE = "2ebc97a3d9b5eb2c0658d7d71305562d2c5c26895f729a154d51a2403a9954c3"
DRAFT = "f44241a93cfa6309b967049442e412f3d03d5aa05cc08c5d889c1b7300c8087d"
ROOT = OUT.parents[1] / "v06-3/private"
TEMPLATES = ("bareGroup", "commonName", "bodied", "shaped", "likeBody", "bodyShape")


def reconcile(draft, reviewed, control):
    birds = read(MASTER)["species"]
    eligible = set(read(REGION)["verifiedRecorded"])
    owners = {e["id"]: e for e in reviewed["entries"]}
    audit, types = {}, {}
    for proposal in draft["species"]:
        matches = [b for b in birds if b["scientificName"] == proposal["scientificName"]]
        require(len(matches) == 1, "Ambiguous identity")
        bird = matches[0]
        key = bird["id"]
        require(key not in audit and proposal.get("id", key) == key and
                proposal["englishName"] == bird["englishName"], "Identity conflict")
        owner = owners[key]
        require(owner["status"] == "approved" and owner["scientificName"] == bird["scientificName"],
                "Missing reviewed record")
        use = key in eligible
        require(use == (key in control) == proposal["expectedEligibility"].startswith("eligible-"),
                "Eligibility conflict")
        vocab = proposal["birdType"]
        prompts = vocab["experimentalPrompts"]
        require(set(prompts["general"]) == set(TEMPLATES) and
                set(prompts["specific"]) == (set(TEMPLATES) if vocab["specific"] else set()),
                "Incomplete templates")
        changed = [k for k in a02.GROUPS if proposal["sourceTraits"][k] != owner[k]]
        audit[key] = dict(name=bird["englishName"], eligible=use, ownerPrecedence=changed,
                          sourcesMatch=proposal["sources"] == owner["sources"], birdType=vocab)
        if use:
            types[key] = prompts
    require(len(audit) == 30 and types.keys() == control.keys() and len(types) == 28, "Coverage drift")
    return audit, types


def experiments(types, rows):
    # Each condition uses exactly one type phrase per bird, never extra votes for narrower labels.
    result = {}
    for level in ("general", "specific"):
        for template in TEMPLATES:
            for key, prompts in types.items():
                term = (prompts[level] or prompts["general"])[template]
                anatomy = rows[key]["prompts"]["B"][0]
                for mode, lines in (("type", [term]), ("text", [anatomy + ", " + term]),
                                    ("mean", [anatomy, term])):
                    result.setdefault(f"{mode}/{level}/{template}", {})[key] = lines
    return result


@torch.inference_mode()
def build(draft, reviewed, name):
    require(name.replace("-", "").isalnum() and not (ROOT / name).exists(), "Choose a fresh run")
    control = OUT / "run-3/v06.json"
    require(digest(draft) == DRAFT and digest(reviewed) == REVIEW and digest(control) == PIN, "Input drift")
    pack = read(control)
    require(pack["dataset"] == mapping_digest(), "Anatomy mapping changed")
    audit, types = reconcile(read(draft), read(reviewed), pack["rows"])
    tests = experiments(types, pack["rows"])
    terms = {p for t in types.values() for group in t.values() for p in group.values()}
    require(len(terms) == 96, "Unexpected vocabulary")
    lines = sorted({p for table in tests.values() for prompts in table.values() for p in prompts}
                   - pack["vectors"].keys())
    tokenizer = a02.identify.open_clip.get_tokenizer(f"local-dir:{a02.identify.MODEL_DIR}")
    for line in lines:
        ids = [tokenizer.sot_token_id, *tokenizer.encode(line), tokenizer.eot_token_id]
        require(len(ids) <= tokenizer.context_length and tokenizer([line])[0].tolist()[:len(ids)] == ids,
                "Prompt would truncate: " + line)
        pack["tokens"][line] = len(ids)
    vectors = a02.encoder()(lines).numpy()
    pack["vectors"].update({p: encode(v) for p, v in zip(lines, vectors, strict=True)})
    pack.update(version="V06.3", anatomy=PIN, dataset=DRAFT, experiments=tests, birdTypes=types)
    folder = ROOT / name
    folder.mkdir(parents=True)
    save(folder / "audit.json", audit)
    save(folder / "v06.json", pack)
    print(len(lines), max(pack["tokens"][p] for p in lines), digest(folder / "v06.json"))


def variants(pack, base):
    tables, vectors = representations(pack, base)
    for label, table in pack["experiments"].items():
        tables[label] = {k: combine([vectors[p] for p in lines], False) for k, lines in table.items()}
    return tables, vectors


def replay(name, trial):
    require(name.replace("-", "").isalnum(), "Invalid run")
    file = ROOT / name / "v06.json"
    pack = read(file)
    require(pack["anatomy"] == PIN and pack["dataset"] == DRAFT, "Input mismatch")
    run(name, trial, root=ROOT, checksum=BUNDLE, dataset=DRAFT, make_variants=variants)
    folder = file.parent / trial
    populations = read(folder / "cases.json")
    groups = {}
    for population, cases in populations.items():
        if population == "uncovered":
            continue
        groups[population] = {}
        for label, table in pack["experiments"].items():
            if not label.startswith("type/"):
                continue
            terms = {v[0] for v in table.values()}
            results = []
            for case in cases:
                target = table[case["target"]][0]
                scores = case["prompts"]
                other = max(terms - {target}, key=lambda p: (scores[p], p))
                results.append(dict(index=case["index"], expected=target, rival=other,
                                    margin=scores[target] - scores[other]))
            groups[population][label] = dict(groups=len(terms), hits=sum(r["margin"] > 0 for r in results),
                                              cases=results)
    save(folder / "groups.json", groups)


if __name__ == "__main__":
    if sys.argv[1] == "build":
        build(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4])
    elif sys.argv[1] == "replay":
        replay(*sys.argv[2:])
    else:
        raise SystemExit("Expected build or replay")
