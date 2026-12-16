"""AI-A03.3 nested five-shot replay. Freeze before computing any scores."""
import json
import sys

import a03_three as three
from a03_split import OUTPUTS, SPLIT, digest

OUT = OUTPUTS / "ai-a03-3"
MANIFEST = OUT / "references.json"
# Original one-shot sheet index -> two additions, in reference order.
ADDITIONS = {
    7: (5, 8, "Only remaining reserves. Wider perch framing and a different head angle, same burst."),
    13: (11, 12, "Only remaining reserves. Two wider views from the same branch sequence."),
    34: (32, 33, "Only remaining reserves. Distant flight and perched silhouette, screenshot origins uncertain."),
    43: (42, 46, "Side view among rocks and a shadowed angled view. Same series, omitted similar perch #45."),
    63: (61, 62, "Only remaining reserves. Contrasting side views on log and ground, screenshot origins uncertain."),
    82: (80, 83, "Walking profile and upright on a branch. Skipped #81 with similar ground setting to #82."),
}


def freeze():
    prior = three.frozen()
    if digest(SPLIT) != prior["split"]:
        raise ValueError("One-shot split changed")
    pool = json.loads(SPLIT.read_bytes())
    used = set(prior["queries"])
    for key, group in prior["references"].items():
        photos = group["photos"]
        i, j, reason = ADDITIONS[photos[0]["index"]]
        for photo in (pool[i], pool[j]):
            if photo["role"] != "reserve" or photo["id"] != key:
                raise ValueError("Wrong reserve identity")
            photos.append(photo)
        group["additions"] = reason
        used.update(p["sha256"] for p in photos)
    if len(used) != 49 + 6 * 5:
        raise ValueError("Reference overlap")
    data = json.dumps(dict(parent=three.SELECTION, **prior), indent=2).encode()
    OUT.mkdir(exist_ok=True)
    if not MANIFEST.exists():
        MANIFEST.write_bytes(data)
    if MANIFEST.read_bytes() != data:
        raise ValueError("Refusing to replace the frozen five-shot selection")
    print(digest(MANIFEST))

SELECTION = "672dcdd1c578ff29ac1ec5ded9b4386f6644183d7d337df5f6f36ce385779514"


def frozen():
    if digest(MANIFEST) != SELECTION:
        raise ValueError("Unexpected selection. Run a03_five.py freeze first.")
    return json.loads(MANIFEST.read_bytes())


def run(name):
    out = OUT / name
    if not name.replace("-", "").isalnum() or out.exists():
        raise ValueError("Use a fresh run name")
    selection = frozen()
    data, configs = three.replay()
    cases = data["cases"]
    prior = json.loads((three.OUT / "run-1/cases.json").read_bytes())
    if (cases != prior["cases"] or prior["selection"] != selection["parent"]
            or selection["queries"] != [c["photo"]["sha256"] for c in cases]):
        raise ValueError("Three-shot replay mismatch")
    extra = {"five-" + k: v for k, v in configs.items() if v[0] in three.METHODS}
    three.score_set(cases, selection, extra, "five")
    three.write_results(out, data, {**configs, **extra}, SELECTION, ("three", "five"))


if __name__ == "__main__":
    if sys.argv[1] == "freeze":
        freeze()
    else:
        run(sys.argv[1])
