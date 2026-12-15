# BETA-03A — local directory photography

This developer tool builds a private review package for [BirdMedia](../BN-DOC-004-Database-and-Data-Design-v1.0.md) following the [photography guidelines](../BN-DOC-008-UI-UX-Design-Guidelines-v1.0.md). It does not publish assets or change the catalogue, browser or AI inputs.

## Run from the repository root in PowerShell

Use the existing [AI virtual environment](../../tools/ai/README.md) with Pillow and WebP support. No new dependencies. The default archive is `D:\birdnet-photos\English species name\photo.jpg`. Each species folder may contain multiple JPEG, PNG or WebP still images. Keep originals and the watermark outside the checkout.

```powershell
$py = '.\tools\ai\.venv\Scripts\python.exe'
& $py -B -c "import PIL; from PIL import features; print(PIL.__version__, features.check('webp'))"
$tool = 'scripts/data/process_photos.py'
& $py -B $tool --dry-run
& $py -B $tool
& $py -B $tool --validate
& $py -B -m unittest discover -s scripts/data -p test_process_photos.py -v
```

For another archive, use the same `--source` and `--output` on each invocation. Use one output per source root. The default is `private/bird-media`. Inside the checkout only `private/` is accepted. Use a local private directory outside the web root for external output. Never run two writers together. Save a backup of the whole package, especially the private registry. Keep reports private because they list filenames.

Dry run hashes inputs, checks reusable files and decodes changed inputs without writing. Review ambiguous, unmatched, ignored, duplicates, removed and unusedCredits before running. Only immediate files in immediate species folders are scanned. Links, nested folders and unsupported extensions are ignored. Missing source roots, invalid configuration and conflicting species assignments fail. Decode errors prevent a manifest update. A failed run can leave unreferenced assets. Resolve the issue and rerun. Validation needs only the package and the checked-in catalogue.

## Optional private settings

Save a JSON file under `private/photos.json`. This example uses illustrative filenames and no rights claims. Replace the primary filename or use an empty list. Supply exact relative paths with forward slashes. Remove unused overrides.

```json
{
  "variants": {
    "thumbnail": [320, 80],
    "preview": [800, 85],
    "large": [1600, 92]
  },
  "watermark": {"mode": "PRESERVE"},
  "defaults": {"photographer": null, "copyright": null, "license": null},
  "photos": {"Common Kingfisher/one.jpg": {"photographer": null}},
  "primary": ["Common Kingfisher/one.jpg"],
  "folders": {"Reviewed folder spelling": "134a84a2-dfae-4ade-b7ed-8dc2dd935d8b"}
}
```

The example UUID denotes Annam Prinia. Use only owner-confirmed assignments from `data/master/birds.json`. Overrides take precedence and require active UUIDs. Repeat the configuration on every processing run once enabled. Use an explicit empty object to reset settings.

```powershell
$options = @('--source','D:\birdnet-photos','--config','private/photos.json','--output','private/bird-media')
& $py -B $tool @options --dry-run
& $py -B $tool @options
& $py -B $tool @options --validate
```

- Variant pairs are longest edge in pixels and lossy WebP quality (1–100). Defaults above are also the approved edge ceilings. EXIF orientation is applied first. Each variant is independently reduced from oriented pixels with Lanczos, without enlarging, cropping or changing source bytes. Embedded EXIF, GPS, XMP, comments and ICC profiles are omitted. Colour-managed originals may render differently. Visible content can still reveal location.
- PRESERVE retains visible watermarks through ordinary resizing and compression. NONE adds nothing. Neither detects or removes existing marks. APPLY adds a visible transparent PNG at bottom right after resizing. For example use `{"mode":"APPLY","png":"logo.png","widthPercent":25,"opacity":80}`. Resolve the PNG relative to the settings file. Both percentages are integers 1–100. The logo is never enlarged. Use a sufficiently large logo. Only apply it to photographs where a new mark is appropriate.
- Per-photo credits override individual defaults. Missing values remain null. Enter only approved public credit text and licence or permission details. All media remain PENDING_REVIEW. Verify species, authorship, copyright, licence and any visible sensitive details before distribution. Credits live in the manifest. Do not rely on embedded metadata.
- Match normalized current English names, same-concept historical names and unambiguous v6 labels without conflicting decisions. Case, hyphens, apostrophes and spaces are normalized. Changed historical concepts and unresolved labels require review, even with one local successor. There is no fuzzy matching. The identification candidate filter is independent of directory photography.

## Identity, integrity and incremental updates

`registry.json` stores private relative filenames, source SHA-256 hashes, processing recipes, UUIDs and inactive records. Never distribute it. `manifest.json` contains the active items, independent schema and content versions, catalogue version and master digest. The media version hashes the sorted, indented UTF-8 manifest with a trailing newline before adding mediaVersion. Every variant has a relative storage key, dimensions, quality, bytes and SHA-256. Use only referenced files from `assets/`. Files may be shared by identical encoded variants.

A species and path keep the assigned random UUID across replacements. An exact same-species rename can reuse an absent path’s UUID by content. Update path-specific settings after renames. A simultaneous move and edit cannot reliably preserve identity. Exact source duplicates share one entry within a species, preferring a requested primary, then an existing path, then filename order. Cross-species duplicates require correction. A requested primary must be unique per species and present. Otherwise retain the previous primary when available or use the first relative path.

A changed source, recipe, encoder version or logo regenerates the variants. Changes to credits or primary flags reuse valid images. Missing files can be rebuilt. Damaged files fail validation and need separate review. Removed or newly unmapped sources leave the active manifest but stay in the registry. Replacements and removals never delete earlier WebP files. Each JSON file is replaced atomically, registry first. If interrupted between updates, rerun processing with the same settings and validate before use.
