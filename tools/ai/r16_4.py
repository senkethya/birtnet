"""Build the local R16.4 UI asset from frozen labels and six cached comparisons."""
import base64
import json

import numpy as np

import r15_3 as generator
from r16 import BASE, check, digest, read, table
from r16_3 import inputs
from r16_2 import csv_rows


def build():
    plans = inputs()  # verifies baseline, input and Phase A hashes without scoring any image
    root = BASE.parent
    summary = root / "r16.3/summary.json"
    check(digest(summary) == "9511f66d55ca68fd5d2d5f0b9ea8c0b6ebcdf967110c1723074b9be5e9bfbf4b", "R16.3 summary")
    meta = read(summary)
    labels = generator.TREE / "txt_emb_species.json"
    check(digest(labels) == read(BASE / "manifest.json")["treeFiles"][labels.name], "Tree labels")
    names = read(labels)
    birds = {b["uuid"]: b for b in table("bySpecies.csv")}
    provenance = root / "r15.3/embedding-provenance.json"
    check(digest(provenance) == "2f69934e0802701e43e301bbe5247ed180769c68f00a53c66e2c45b32e257e4b", "Generated labels")
    generated = {r["id"]: r for r in read(provenance) if r["prompts"]}
    rows = {}
    for r in table("representation-provenance.csv"):
        uid = r["id"]
        b = birds[uid]
        if r["index"]:
            label = names[int(r["index"])]
            check(label[0] == json.loads(r["lineage"]), uid)
            text, = generator.prompts(label)
        else:
            text, = json.loads(r["prompts"])
            check(generated[uid]["prompts"] == [text] and generated[uid]["sha256"] == r["sha256"], uid)
        rows[uid] = dict(name=b["english"], scientific=b["scientific"], family=b["family"],
                         genus=b["genus"], source=r["source"], prompt=text, index=r["index"] or None,
                         tokens=None if r["index"] else generated[uid]["tokens"])
    presets = []
    for (plan, _), run in zip(plans, meta["runs"], strict=True):
        check(plan["uuid"] == run["uuid"] and plan["bn0"] == run["bn0"] and plan["bn1"] == run["bn1"], "Preset")
        presets.append(dict(id=run["uuid"], base=run["base"], scope=run["scope"],
                            prompts=[run["bn0"], run["bn1"]]))
    path = root / "r16.3/beb6d9ce52b03f43545689d14c51865f5ea566788b1b9ae4698db7748212c990.npy"
    check(digest(path) == "16cc12ba49dad06bd14afd8a122fe17da557efda8b8f25a0a8dcc0132a490df6", "R16.3 vectors")
    encoded = {}
    for (_, local), ext, run in zip(plans, np.load(path), meta["runs"], strict=True):
        for key, vector in (("bn0", local), ("bn1", ext)):
            check(generator.sha(vector.tobytes()) == run[key+"Hash"], run["target"])
            encoded[run[key]] = dict(tokens=run[key+"Tokens"], vector=base64.b64encode(vector).decode(),
                                     source="R16.2" if key == "bn0" else "R16.3")
    check(len(rows) == 711 and len(presets) == 6, "Coverage")
    out = root / "r16.4/native.json"
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(json.dumps(dict(model=meta["model"], rows=rows, presets=presets, encoded=encoded),
                               separators=(",", ":"), sort_keys=True).encode())
    # Separate, ignored local test fixtures. These are never served by Vite.
    case_file = root / "r16.3/cases.csv"
    check(digest(case_file) == "0cf44d25b4c0f02cf9b30a6c74e02c154ee5167ebc511edf2739284659ba26b0", "Cases")
    cases = csv_rows(case_file)
    images = root / "r14/private/images.json"
    check(digest(images) == meta["imageCache"], "Image cache")
    features = {r["sha256"]: r["O"] for r in read(images)}
    samples = []
    for preset in presets:
        row = next(r for r in cases if r["target"] == r["truth"] and r["base"] == preset["base"]
                   and r["uuid"] == preset["id"])
        samples.append(dict(image=features[row["sha256"]],
                            scores=[float(row[k]) for k in ("B", "BN0", "BN1")],
                            ranks=[int(row[k+"Rank"]) for k in ("B", "BN0", "BN1")],
                            prompts=[row["bn0"], row["bn1"]]))
    out.with_name("checks.json").write_text(json.dumps(samples), encoding="utf8")
    print(digest(out))


if __name__ == "__main__":
    build()
