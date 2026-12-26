"""R15.2 local validation only. Never write to the active catalogue or public assets."""
import csv
import hashlib
import json
import sys
from collections import defaultdict
from copy import deepcopy
from pathlib import PureWindowsPath

import numpy as np

import r12

ROOT = r12.ROOT
sys.path.insert(0, str(ROOT / "scripts/data"))
from audit_ebird import audit
from reconcile_cambodia import SNAPSHOT, reconcile, regional_species
from validate_catalogue import R15_CODES, load_master, release_metadata, require, validate

OUT = r12.AI / "outputs/r15.2"
R14 = r12.AI / "outputs/r14"
REVIEW = ROOT / "R15.1-taxonomy-mapping-review.json"
PIN = "089f16501358612639558e5773a58dc13f032a96a1f8f3574a7474dc6419a508"
TREE = r12.HUB / "datasets--imageomics--TreeOfLife-200M/snapshots" / r12.TREE / "embeddings"
# Reviewed source is pinned. These are additional scope blocks, never automatic substitutions.
HOLD = {
    "Cyornis brunneatus": "No evidence 346942 excludes Nicobar Jungle Flycatcher after the 2011 split.",
    "Larvivora akahige": "No evidence the old Erithacus class excludes Izu Robin after the 2022 split.",
    "Muscicapa dauurica": "Name correction documented but assignment of siamensis and umbrosa unverified.",
    "Microtarsus melanocephalos": "Two Black-headed Bulbul classes. Andaman has its own row but the limits of the two aliases are not explicit.",
    "Anarhynchus alexandrinus": "Separate White-faced, Snowy and Javan rows exist but historical Kentish class limits are not documented.",
}
# Search probes, including rejected parents. Never feed these back into selection.
PROBES = {
    "Terpsiphone incei": ["Terpsiphone paradisi incei", "Terpsiphone paradisi", "Tchitrea incei"],
    "Garrulax ferrarius": ["Garrulax strepitans ferrarius", "Garrulax strepitans", "Garrulax milleti"],
    "Dicaeum cambodianum": ["Dicaeum ignipectus cambodianum", "Dicaeum beccarii cambodianum",
                           "Dicaeum ignipectus", "Dicaeum beccarii"],
    "Cyornis brunneatus": ["Rhinomyias brunneatus nicobaricus", "Cyornis nicobaricus", "Rhinomyias nicobaricus"],
    "Larvivora akahige": ["Larvivora tanensis", "Erithacus tanensis", "Erithacus akahige tanensis"],
    "Anarhynchus alexandrinus": ["Charadrius dealbatus", "Charadrius nivosus", "Charadrius javanicus"],
    "Microtarsus melanocephalos": ["Pycnonotus fuscoflavescens"],
    "Muscicapa dauurica": ["Muscicapa williamsoni", "Muscicapa siamensis", "Muscicapa umbrosa"],
}


def save(name, data):
    path = OUT / name
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")


def inputs():
    r12.verify(REVIEW, PIN)
    review = r12.read(REVIEW)
    for key, digest in review["inputSha256"].items():
        r12.verify(R14 / key, digest)
    for key, digest in r12.read(R14 / "summary.json")["assets"].items():
        path = PureWindowsPath(key).as_posix()
        # R14 used R12, before the public installation switched to R15.5.
        asset = r12.OUT / Path(path).name if path in {"public/local-ai/official.json", "public/local-ai/official.f32"} else ROOT / path
        r12.verify(asset, digest)
    for key, digest in r12.read(r12.AI / "checksums.json").items():
        r12.verify(r12.AI / "models" / r12.MODEL / key, digest)
    for key, digest in r12.FILES.items():
        r12.verify(TREE / key, digest)
    base = r12.read(r12.OUT / "official.json")
    require(base["model"] == review["imageModelRevision"] == r12.MODEL and
            base["tree"] == review["treeOfLifeRevision"] == r12.TREE, "Revision mismatch")
    with (R14 / "coverage.csv").open(encoding="utf-8-sig", newline="") as stream:
        coverage = {r["uuid"]: r for r in csv.DictReader(stream)}
    with (R14 / "unmapped-species.csv").open(encoding="utf-8-sig", newline="") as stream:
        require({r["uuid"] for r in csv.DictReader(stream)} ==
                {r["speciesId"] for r in review["records"]}, "R14 identity mismatch")
    return review, base, coverage


def stage_catalogue(original, updates):
    master = deepcopy(original)
    birds = {b["id"]: b for b in master["species"]}
    require(original["datasetVersion"] == "0.2.2" and len(updates) == 3 and
            {birds[u["speciesId"]]["externalReferences"]["ebirdCode"] for u in updates} == R15_CODES,
            "Unexpected occurrence change")
    master["datasetVersion"] = "0.2.3"
    master["sources"].append(dict(id="owner-2026-12-19", title="R15.1 Cambodia occurrence confirmations",
                                  authority="BirdNet owner", version="2026-12-19", accessedAt="2026-12-19",
                                  sha256=PIN, notes="Confirmation date only. Observation dates unverified."))
    regional = regional_species()
    before = r12.read(ROOT / "data/occurrence/cambodia.json")
    r12.verify(SNAPSHOT, before["sourceSha256"])
    groups, extra = reconcile(original, regional)
    require(before["regionalOnlyCodes"] == extra and all(before[k] == v for k, v in groups.items())
            and before["masterSha256"] == release_metadata(original)["masterSha256"], "Regional baseline")
    after = deepcopy(before)
    for u in updates:
        b = birds[u["speciesId"]]
        require(all(u[k] == b[k] for k in ("scientificName", "englishName")) and
                b["occurrenceStatus"] == u["fromOccurrence"] == "POTENTIAL" and
                u["toOccurrence"] == "RECORDED" and u["fromRegionalPolicy"] == "potentialListed"
                and u["proposedRegionalPolicy"] == "verifiedRecorded", "Confirmation mismatch")
        b["occurrenceStatus"] = "RECORDED"
        b["occurrenceEvidence"] = dict(sourceId="owner-2026-12-19", status="RECORDED",
                                       ebirdCode=b["externalReferences"]["ebirdCode"])
        after["potentialListed"].remove(b["id"])
        after["verifiedRecorded"].append(b["id"])
    after["verifiedRecorded"].sort()
    validate(master)
    audit(master)
    updated, remaining = reconcile(master, regional)
    require(extra == remaining and all(after[k] == v for k, v in updated.items()), "Unexpected policy change")
    after.update(version="2026-12-19", masterSha256=release_metadata(master)["masterSha256"])
    return master, before, after


def check_row(names, vectors, lead):
    i = lead["index"]
    require(type(i) is int and 0 <= i < len(names), "Invalid index")
    lineage, common = names[i]
    require(len(lineage) == 7 and lineage[:3] == ["Animalia", "Chordata", "Aves"] and
            " > ".join(lineage) == lead["lineage"] and " ".join(lineage[-2:]) == lead["name"]
            and common == lead["common"], f"Label mismatch {i}")
    require(abs(float(np.linalg.norm(vectors[:, i])) - 1) < 1e-5, f"Invalid vector {i}")


def check_unique(rows):
    for key in ("index", "id", "scientificName"):
        require(len({r[key] for r in rows}) == len(rows), f"Duplicate {key}")


def search_index(names):
    index = defaultdict(set)
    for i, (lineage, common) in enumerate(names):
        if lineage[2] == "Aves":
            for term in (" ".join(lineage[-2:]), lineage[-1], common):
                if term:
                    index[term.casefold()].add(i)
    return index


def search(r, bird, history, names, index):
    name = r["scientificName"]
    terms = {name, name.split()[1], r["englishName"], *PROBES.get(name, [])}
    for old in history:
        if bird["id"] in old["targetIds"]:
            terms.update([old["scientificName"], old["englishName"]])
    for ref in bird["legacyReferences"]:
        for entry in [ref, ref.get("robson") or {}]:
            terms.update(entry.get(k) for k in ("scientificName", "englishName") if entry.get(k))
    terms.update(x["name"] for x in r["allR14Leads"])
    found = sorted({i for term in terms for i in index.get(term.casefold(), [])})
    return dict(queries=sorted(terms), hits=[dict(index=i, lineage=names[i][0], common=names[i][1]) for i in found])


def decision(r, bird):
    name = r["scientificName"]
    x = r["candidateMapping"]
    sources = list(r["sourceUrls"])
    if name == "Anarhynchus atrifrons":
        require(x is None and bird["externalReferences"]["avibaseId"] == "avibase-828D3D5A",
                "Tibetan Sand-Plover concept changed")
        x = dict(index=342128, name="Charadrius atrifrons", common="Tibetan sand plover",
                 lineage="Animalia > Chordata > Aves > Charadriiformes > Charadriidae > Charadrius > atrifrons")
        sources.extend(["https://www.birds.cornell.edu/clementschecklist/introduction/updateindex/october-2023/updates-and-corrections/",
                        "https://avibase.bsc-eoc.org/species.jsp?avibaseid=828D3D5A6AFE2F26"])
        return x, True, "Distinct daughter species, documented original combination. Reject shared 342142.", sources
    if name in HOLD or not x:
        return x, False, HOLD.get(name, r["reviewNote"]), sources
    require(r["decision"] == "proposed_alias" and x in r["allR14Leads"], "Not reviewed")
    return x, True, "Reviewed species alias, unique scientific row, no unresolved split identified.", sources


def evaluate(review, base, coverage, master, names, vectors, before, after):
    birds = {b["id"]: b for b in master["species"]}
    baseline = {r["id"] for r in base["rows"]}
    records = review["records"]
    require(len(records) == 107 and sum(bool(r["candidateMapping"]) for r in records) == 74 and
            len(baseline) == 604 and birds.keys() == coverage.keys() and
            {r["speciesId"] for r in records} == birds.keys() - baseline, "Review scope")
    index = search_index(names)
    rows = list(base["rows"])
    leads = defaultdict(list)
    searches, diff = {}, []
    proposed = []
    for r in records:
        uid, name = r["speciesId"], r["scientificName"]
        bird, old = birds[uid], coverage[uid]
        require(name == bird["scientificName"] == old["scientific"] and
                r["englishName"] == bird["englishName"] == old["english"] and
                r["genus"] == old["genus"] == name.split()[0] and r["family"] == old["family"] and
                r["occurrence"] == old["occurrence"] and r["regionalPolicy"] == old["regionalPolicy"]
                and uid in before[r["regionalPolicy"]] and r["sourceUrls"], f"Identity mismatch {name}")
        searches[name] = search(r, bird, master["taxonomyHistory"], names, index)
        # Only explicit historical probes can create a conflict, never incidental epithet hits.
        for hit in searches[name]["hits"]:
            if " ".join(hit["lineage"][-2:]) in PROBES.get(name, []) and not r["allR14Leads"]:
                leads[hit["index"]].append(name)
        for lead in r["allR14Leads"]:
            check_row(names, vectors, lead)
            leads[lead["index"]].append(name)
        x, selected, reason, sources = decision(r, bird)
        inspected = list(r["allR14Leads"])
        if x:
            check_row(names, vectors, x)
            if x not in inspected:
                inspected.append(x)
            require(index[x["name"].casefold()] == {x["index"]} and
                    any(h["id"] == uid and h["relationship"] == "SAME_CONCEPT"
                        for h in master["taxonomyHistory"]), f"Non-unique or changed concept {name}")
            item = dict(id=uid, scientificName=name, index=x["index"], lineage=names[x["index"]][0])
            if r["candidateMapping"]:
                proposed.append(item)
            if selected:
                rows.append(item)
        policy = "verifiedRecorded" if uid in after["verifiedRecorded"] else r["regionalPolicy"]
        diff.append(dict(speciesId=uid, englishName=r["englishName"], scientificName=name,
                         family=r["family"], ebirdCode=bird["externalReferences"]["ebirdCode"],
                         decision="selected" if selected else "held", reason=reason, reviewNote=r["reviewNote"],
                         sourceUrls=sources, occurrenceBefore=r["occurrence"],
                         occurrenceAfter=bird["occurrenceStatus"], policyBefore=r["regionalPolicy"],
                         policyAfter=policy, recordedCandidate=selected and policy == "verifiedRecorded",
                         validation="labels and vectors verified" if r["allR14Leads"] else "no distinct row",
                         proposedIndex=x["index"] if r["candidateMapping"] else None, selectedIndex=x["index"] if selected else None,
                         leads=inspected))
    check_unique(base["rows"] + proposed)
    check_unique(rows)
    existing = {r["index"]: r["scientificName"] for r in base["rows"]}
    conflicts = [dict(index=i, baseline=existing.get(i), leads=taxa)
                 for i, taxa in leads.items() if len(taxa) > 1 or i in existing]
    return sorted(rows, key=lambda r: r["index"]), diff, conflicts, searches


def counts(rows, master, regional, coverage):
    mapped = {r["id"] for r in rows}
    result = {"mapped": len(mapped)}
    for k in ["verifiedRecorded", "potentialOnly", "potentialListed", "unsupported", "unresolved"]:
        result[k] = [len(mapped.intersection(regional[k])), len(regional[k])]
    for k in ["RECORDED", "POTENTIAL", "Pittidae", "recordedPittidae"]:
        ids = {b["id"] for b in master["species"] if b["occurrenceStatus"] == k}
        if k.endswith("Pittidae"):
            ids = {uid for uid, r in coverage.items() if r["family"] == "Pittidae"}
            if k == "recordedPittidae":
                ids.intersection_update(regional["verifiedRecorded"])
        result[k] = [len(mapped & ids), len(ids)]
    return result


def main():
    review, base, coverage = inputs()
    original = load_master()
    master, before, after = stage_catalogue(original, review["occurrenceUpdates"])
    names = r12.read(TREE / "txt_emb_species.json")
    vectors = np.load(TREE / "txt_emb_species.npy", mmap_mode="r")
    require(vectors.shape == (768, len(names)) == (768, 867455) and vectors.dtype == "<f4", "Tree shape")
    require(r12.map_species(names, original)[0] == base["rows"], "R12 mapping drift")
    rows, diff, conflicts, searches = evaluate(review, base, coverage, master, names, vectors, before, after)
    matrix = np.ascontiguousarray(vectors[:, [r["index"] for r in rows]].T, dtype="<f4")
    require(np.all(np.abs(np.linalg.norm(matrix, axis=1) - 1) < 1e-5), "Invalid staged vectors")
    previous = {r["index"] for r in base["rows"]}
    require(matrix[[r["index"] in previous for r in rows]].tobytes() ==
            (r12.OUT / "official.f32").read_bytes(), "Baseline vector drift")
    require(len(rows) == 674 and len(diff) == 107, "Decision count drift")
    save("master/birds.json", master)
    save("master/manifest.json", release_metadata(master))
    require(load_master(OUT / "master/birds.json") == master, "Staged catalogue readback")
    save("occurrence/cambodia.json", after)
    save("occurrence/confirmations.json", review["occurrenceUpdates"])
    save("official.json", {**base, "rows": rows})
    (OUT / "official.f32").write_bytes(matrix.tobytes())
    save("search.json", searches)
    save("conflicts.json", conflicts)
    save("diff.json", diff)
    with (OUT / "diff.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.DictWriter(stream, fieldnames=diff[0].keys())
        writer.writeheader()
        for row in diff:
            writer.writerow({k: json.dumps(v, ensure_ascii=False) if isinstance(v, list) else v
                             for k, v in row.items()})
    files = ["master/birds.json", "master/manifest.json", "occurrence/cambodia.json",
             "occurrence/confirmations.json", "official.json", "official.f32",
             "search.json", "conflicts.json", "diff.json", "diff.csv"]
    summary = dict(version="R15.2", status="staged only", reviewSha256=PIN, inputs=review["inputSha256"],
                   model=r12.MODEL, tree=r12.TREE, treeFiles=r12.FILES,
                   before=counts(base["rows"], original, before, coverage),
                   after=counts(rows, master, after, coverage),
                   sha256={f: hashlib.sha256((OUT / f).read_bytes()).hexdigest() for f in files})
    save("manifest.json", summary)
    print(summary["before"], summary["after"], conflicts)


if __name__ == "__main__":
    main()
