"""AI-A02.1: build private text overlays and replay the frozen 623-way ranker."""
import argparse
import sys
from pathlib import Path

from verify_offline import attempts, block_network

if __name__ == "__main__":
    sys.addaudithook(block_network)

import numpy as np
import torch

import a01 as base
import identify
from a02_images import SPECIES, folder, signature
from species_embeddings import require

GROUPS = ("general", "male", "female", "juvenile")
TEMPLATE = Path(__file__).with_name("a02_template.json")


def validate(entries, birds):
    wanted = {b["id"]: b for b in birds if b["englishName"] in SPECIES}
    require(len(wanted) == len(entries) == 6, "Expected six species")
    approved = {}
    for entry in entries:
        key = entry["id"]
        bird = wanted.pop(key, None)
        require(bird and all(entry[k] == bird[k] for k in ("englishName", "scientificName")),
                "Unknown, repeated or mislabelled UUID")
        require(set(entry) == {"id", "englishName", "scientificName", "status", "sources", *GROUPS},
                "Unexpected characteristic fields")
        for field in ("sources", *GROUPS):
            lines = entry[field]
            require(isinstance(lines, list) and all(isinstance(s, str) and s.strip() for s in lines)
                    and len(set(lines)) == len(lines), f"Check {field}")
        require(entry["status"] in ("draft", "approved"), "Invalid review status")
        if entry["status"] == "approved":
            require(entry["sources"] and any(entry[g] for g in GROUPS), "Missing source or prompts")
            approved[key] = entry
    return approved


def encoder():
    identify.verify_model(identify.MODEL_DIR)
    torch.set_num_threads(8)
    source = f"local-dir:{identify.MODEL_DIR}"
    model = identify.open_clip.create_model(source, device="cpu", precision="fp32", require_pretrained=True)
    model.eval()
    tokenizer = identify.open_clip.get_tokenizer(source)

    def encode(lines):
        require(all(len(tokenizer.encode(s)) + 2 <= tokenizer.context_length for s in lines),
                "Shorten prompt to avoid truncation")
        batches = tokenizer(lines).split(16)
        return identify.unit(torch.cat([model.encode_text(batch) for batch in batches]))
    return encode


def prototypes(entry, taxonomy, encode, named, separate, weight):
    require(0 <= weight <= 1, "Weight must be in [0,1]")
    groups = {}
    for group in GROUPS:
        prompts = entry[group]
        if prompts:
            if named:
                prompts = [f"A photo of {entry['scientificName']}. {line}" for line in prompts]
            groups[group] = identify.unit(encode(prompts).mean(0))
    if not separate:
        groups = {"pooled": identify.unit(torch.stack(list(groups.values())).mean(0))}
    traits = torch.stack(list(groups.values()))
    blended = identify.unit((1 - weight) * taxonomy + weight * traits) if weight else taxonomy[None]
    return list(groups) if weight else ["taxonomy"], blended.numpy()


def score(images, matrix, overlays):
    # One score per eligible UUID, even when several appearances compete.
    scores = images @ matrix.astype(np.float64).T
    for index, vectors in overlays.items():
        scores[:, index] = (images @ vectors.astype(np.float64).T).max(axis=1)
    return scores


def replay(source, out, candidates, matrix, overlays, manifest):
    info = base.read(source / "info.json")
    require(info["master"] == manifest["masterSha256"] and info["signature"] == signature()
            and info["cache"] == base.sha256(source / "images.npz"), "Refresh image inventory")
    ids = {c["id"] for c in candidates}
    photos = [r for r in base.read(source / "manifest.json")
              if r["split"] not in ("quarantine", "review") and r["id"] in ids
              and (r["source"] == "test" or r["english"] in SPECIES)]
    with np.load(source / "images.npz") as cache:
        images = np.stack([cache[r["sha256"]] for r in photos]).astype(np.float64)
    require(np.allclose(np.linalg.norm(images, axis=1), 1, atol=1e-5), "Invalid cached vector")
    records = []
    for item, scores in zip(photos, score(images, matrix, overlays), strict=True):
        ranked = identify.rank(candidates, scores.tolist(), manifest["logitScale"])
        record = base.evaluate.record(item["path"], item, ranked, None)
        position = record["correct_rank"]
        record.update(split=item["split"], sha256=item["sha256"], correct_score=ranked[position - 1]["cosine"])
        records.append(record)
    base.save(out / "records.json", records)
    print(len(records), "replays with", len(candidates), "candidates")


@torch.inference_mode()
def run(args):
    master, manifest, rows = base.package()
    entries = base.read(args.input or TEMPLATE)
    approved = validate(entries, master["species"])
    if args.input:
        require(approved, "Input has no approved prompts")
    else:
        require(not approved and not args.named and not args.separate and args.weight == 1,
                "Provide --input for experimental options")
    source, out = folder(args.inventory), folder(args.run)
    require(not out.exists(), "Choose a new run name")
    by_id = {s["id"]: s for s in master["species"]}
    candidates = [dict(id=r["speciesId"], name=r["scientificName"], english=by_id[r["speciesId"]]["englishName"])
                  for r in rows]
    matrix = np.fromfile(base.ASSETS / "text.f32", "<f4").reshape(-1, 768)[[r["row"] for r in rows]]
    encode = encoder()
    overlays, groups = {}, {}
    for i, bird in enumerate(candidates):
        key = bird["id"]
        if bird["english"] not in SPECIES:
            continue
        taxonomy = torch.from_numpy(matrix[i])
        if not args.input:
            control = {g: [] for g in GROUPS}
            control["general"] = identify.prompts(bird["name"])
            _, recovered = prototypes(control, taxonomy, encode, False, False, 1)
            actual = torch.from_numpy(recovered[0]).double()
            similarity = float(identify.unit(actual) @ identify.unit(taxonomy.double()))
            require(similarity > 0.99999, "Scientific prompt mismatch")
            print(bird["english"], "prototype cosine", similarity)
        elif key in approved:
            groups[key], overlays[i] = prototypes(approved[key], taxonomy, encode, args.named,
                                                  args.separate, args.weight)
    require(len({b["english"] for b in candidates} & set(SPECIES)) == 6, "Check research eligibility")
    require(len(overlays) == len(approved), "Ineligible research species")
    out.mkdir()
    if overlays:
        np.savez(out / "overlay.npz", **{candidates[i]["id"]: v for i, v in overlays.items()})
    base.save(out / "settings.json", dict(input=entries, inventory=args.inventory, weight=args.weight,
              inventoryHash=base.sha256(source / "manifest.json"), control=args.input is None,
              named=args.named, separate=args.separate, groups=groups, matrix=manifest["sha256"],
              revision=manifest["revision"], candidates=[c["id"] for c in candidates]))
    replay(source, out, candidates, matrix, overlays, manifest)
    require(not attempts, "Unexpected network attempt")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inventory")
    parser.add_argument("run")
    parser.add_argument("--input", type=Path)
    parser.add_argument("--named", action="store_true")
    parser.add_argument("--separate", action="store_true")
    parser.add_argument("--weight", type=float, default=1.0)
    run(parser.parse_args())
