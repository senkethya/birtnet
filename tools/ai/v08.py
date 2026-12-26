"""Build the local V08 package without changing any earlier dataset."""
import json
import sys
from pathlib import Path
from verify_offline import block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

from v07 import ROOT, CATALOGUE, a02, identify, read, require, sha256, encode
from v06_bird_type import BUNDLE, REVIEW, REGION

SOURCE = ROOT.parent / "private/characteristics/V08-characteristics-450-species.json"
CONTROL = ROOT / "v06-3/private/run-1/v06.json"
OUTPUT = ROOT / "v08/private/v08.json"


def prepare(backup):
    draft, control = read(SOURCE), read(CONTROL)
    require(sha256(CONTROL) == BUNDLE and sha256(backup) == REVIEW == control["source"],
            "Reviewed source or V06.3 changed. Reconcile anatomy before encoding.")
    require(sha256(CATALOGUE) == draft["sourceFiles"][-1]["sha256"], "Catalogue changed")
    catalogue = {s["id"]: s for s in read(CATALOGUE)["species"]}
    owners = {e["id"]: e for e in read(backup)["entries"]}
    eligible = set(read(REGION)["verifiedRecorded"])
    profiles = draft["recognitionProfiles"]
    require(profiles["model"]["revision"] == control["revision"] and
            profiles["default"]["representation"] == "G04", "Profile mismatch")
    rows = {}
    for s in draft["species"]:
        uid = s["id"]
        bird = catalogue[uid]
        require(uid not in rows and bird["scientificName"] == s["scientificName"]
                and bird["genusId"] == s["genusId"] and s["experimentalScoringApproved"], uid)
        owner = owners.get(uid)
        traits = s["sourceTraits"]
        if owner:
            require(owner["scientificName"] == s["scientificName"] and owner["status"] == "approved"
                    and (uid in eligible) == (uid in control["rows"]), "Review conflict")
            traits = {key: owner[key] for key in a02.GROUPS}
        if uid in control["rows"]:
            # Frozen owner-derived compact B includes only compatible traits.
            anatomy, = control["rows"][uid]["prompts"]["B"]
        elif owner:
            anatomy = ", ".join(traits["general"])
        else:
            anatomy = ", ".join(t for region in draft["regionGroups"]
                                for t in s["appearances"]["general"][region])
        term = s["birdType"]["experimentalPrompts"]["general"]["bareGroup"]
        require(anatomy and term, "Missing evidence " + uid)
        rows[uid] = dict(scientificName=s["scientificName"], eligible=uid in eligible,
                         descriptions=traits, reviewed=bool(owner), anatomy=anatomy,
                         prompt=anatomy + ", " + term)
    require(len(rows) == 450 and len(owners) == 30 and owners.keys() <= rows.keys(), "Coverage drift")
    config = {key: profiles[key] for key in ("version", "familyOverrides", "genusOverrides")}
    return dict(version=draft["version"], source=sha256(SOURCE), revision=control["revision"],
                review=REVIEW, profiles=config, rows=rows), control


@a02.torch.inference_mode()
def build(backup):
    package, control = prepare(backup)
    tokenizer = identify.open_clip.get_tokenizer(f"local-dir:{identify.MODEL_DIR}")
    texts = sorted({r[k] for r in package["rows"].values() for k in ("prompt", "anatomy")})
    tokens = {line: len(tokenizer.encode(line)) + 2 for line in texts}
    for line, length in tokens.items():
        require(length <= tokenizer.context_length == 77, f"Over budget ({length}): {line}")
    vectors = {p: control["vectors"][p] for p in texts if p in control["vectors"]}
    fresh = [p for p in texts if p not in vectors]
    print(len(texts), len(fresh), max(tokens.values()), sum(r["eligible"] for r in package["rows"].values()), flush=True)
    values = a02.encoder()(fresh).numpy()
    vectors.update({p: encode(v) for p, v in zip(fresh, values, strict=True)})
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("x", encoding="utf8") as stream:
        json.dump(dict(**package, tokens=tokens, vectors=vectors), stream, ensure_ascii=False, allow_nan=False)
    print(sha256(OUTPUT), OUTPUT.stat().st_size)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
