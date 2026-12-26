"""Build a private, taxonomic-only R11 bundle from the two explicit trials."""
import json
import sys
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import v07 as v

OUT = v.ROOT / "r11/private"
SOURCE = Path(__file__).parent / "private/characteristics/V08-characteristics-450-species-R11.json"


def resolve(rule, genus, family):
    v.require(rule["genus"] == genus["scientificName"] and rule["familyId"] == genus["familyId"]
              and genus["orderId"] == family["orderId"], "Taxonomy mismatch")
    values = dict(order=family["order"], family=family["scientificName"], genus=rule["genus"],
                  familyContext=genus["familyContext"], familyCommonGroup=family["commonGroup"],
                  genusCommonGroups=rule.get("genusCommonGroups", genus["commonGroups"]),
                  groupDescription=rule.get("groupDescription"))
    parts = []
    for field in rule["fields"]:
        value = values[field]
        for part in value if isinstance(value, list) else [value]:
            if part and part.strip():
                parts.append(part.strip())
    text = ", ".join(parts)
    v.require(text and text == rule["expectedPrompt"], "Prompt mismatch for " + rule["genus"])
    return dict(rule, order=values["order"], familyContext=values["familyContext"],
                familyCommonGroup=values["familyCommonGroup"], genusCommonGroups=values["genusCommonGroups"])


def build():
    source = v.read(SOURCE)
    v.require(source["species"] == v.read(SOURCE.with_name("V08-characteristics-450-species.json"))["species"],
              "Species records changed")
    p = source["recognitionProfiles"]
    control = v.read(v.ROOT / "v08/private/v08.json")["profiles"]
    v.require(p["default"]["representation"] == "G04" and p["default"]["inheritExactExistingImplementation"]
              and p["model"]["revision"] == v.identify.REVISION and not p["familyOverrides"]
              and [r for r in p["genusOverrides"] if r["representation"] != "custom"] == control["genusOverrides"],
              "Unexpected baseline")
    trials = {}
    for key, size in [("manual-only", 6), ("priority-expanded", 15)]:
        trial = p["r11Trials"][key]
        ids = trial["includeCustomGenusIds"]
        v.require(trial["includeLegacyOverrides"] and len(set(ids)) == len(ids) == trial["expectedCustomCount"] == size,
                  "Trial membership")
        trials[key] = ids
    active = set(trials["priority-expanded"])
    v.require(set(trials["manual-only"]) <= active, "Trial overlap")
    families = {f["id"]: f for f in p["familyVocabulary"]}
    genera = {g["id"]: g for g in p["genusVocabulary"]}
    rules = [resolve(r, genera[r["genusId"]], families[r["familyId"]]) for r in p["genusOverrides"]
             if r["representation"] == "custom" and r["genusId"] in active]
    v.require(len(rules) == 15 and {r["genusId"] for r in rules} == active, "Missing custom overrides")
    prompts = list(dict.fromkeys(r["expectedPrompt"] for r in rules))
    OUT.mkdir(exist_ok=True, parents=True)
    file = OUT / "r11.json"
    cache = {}
    if file.exists():
        last = v.read(file)
        if last["revision"] == v.identify.REVISION:
            cache.update(last["vectors"])
    cache.update(v.read(v.OUT / "v07.json")["vectors"])
    cache.update(v.read(v.OUT / "v071/extra.json")["vectors"])
    for text, row in v.read(v.ROOT / "r10/private/prompts.json").items():
        if row["revision"] == v.identify.REVISION:
            cache[text] = row
    missing = [text for text in prompts if text not in cache]
    if missing:
        tokenizer = v.identify.open_clip.get_tokenizer(f"local-dir:{v.identify.MODEL_DIR}")
        encoded = v.independent(missing, tokenizer, v.a02.encoder())
        cache.update(zip(missing, encoded["rows"], strict=True))
    vectors = {text: cache[text] for text in prompts}
    for row in vectors.values():
        v.require(2 < row["tokens"] <= 77, "Overflow")
        v.vector(row["vector"])
    bundle = dict(version=p["version"], revision=v.identify.REVISION, source=v.sha256(SOURCE),
                  control=control, trials=trials, rules=rules, vectors=vectors)
    file.write_text(json.dumps(bundle, allow_nan=False), encoding="utf8")
    print(len(rules), "verified,", len(missing), "encoded,", [r["tokens"] for r in vectors.values()])


if __name__ == "__main__":
    build()
    v.require(not attempts, "Offline check")
