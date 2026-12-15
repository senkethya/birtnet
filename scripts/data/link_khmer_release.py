"""Bind existing 0.2.1 assets to the names-only 0.2.2 release without inference."""
import hashlib
import json
from pathlib import Path
import shutil

from validate_catalogue import load_master, release_metadata, require

ROOT = Path(__file__).resolve().parents[2]
BASE_SHA = "d59945158ef91bba51c136d12fe63ced9fc9ca14db28e46c82a081416ce1e241"
MATRIX_SHA = "31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1"


def link_vectors(release):
    source = ROOT / "tools/ai/outputs/bioclip2-0.2.1"
    target = source.with_name("bioclip2-0.2.2")
    data = (source / "text.f32").read_bytes()
    meta = json.loads((source / "manifest.json").read_bytes())
    require(meta["datasetVersion"] == "0.2.1" and meta["masterSha256"] == BASE_SHA
            and hashlib.sha256(data).hexdigest() == meta["sha256"] == MATRIX_SHA,
            "Incompatible reference vectors")
    meta.update(datasetVersion=release["datasetVersion"], masterSha256=release["masterSha256"])
    target.mkdir(exist_ok=True)
    dest = target / "text.f32"
    if not dest.exists():
        shutil.copyfile(source / "text.f32", dest)
    require(dest.read_bytes() == data, "Existing matrix differs")
    path = target / "manifest.json"
    if not path.exists():
        path.write_text(json.dumps(meta, indent=2), encoding="utf8")
    require(json.loads(path.read_bytes()) == meta, "Existing embedding metadata differs")


def link_media(master, release):
    folder = ROOT / "private/bird-media"
    path = folder / "manifest.json"
    if not path.exists():
        return
    from process_photos import validate_package, write_json

    records = json.loads((folder / "registry.json").read_bytes())["records"]
    ids = {bird["id"] for bird in master["species"]}
    current = json.loads(path.read_bytes())
    updated = validate_package(records, release, ids, folder)
    if current == updated:
        return
    old = {"datasetVersion": "0.2.1", "masterSha256": BASE_SHA}
    require(current == validate_package(records, old, ids, folder), "Incompatible media")
    write_json(path, updated)


def main():
    master = load_master()
    previous = dict(master, datasetVersion="0.2.1", names=[])
    require(master["datasetVersion"] == "0.2.2" and release_metadata(previous)["masterSha256"] == BASE_SHA,
            "Expected only the Khmer name additions and version change")
    release = release_metadata(master)
    link_vectors(release)
    link_media(master, release)
    print("Linked 0.2.2 to unchanged assets")


if __name__ == "__main__":
    main()
