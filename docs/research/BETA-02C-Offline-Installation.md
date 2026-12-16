# BETA-02C — Offline model installation

## Run locally

Use the existing locked dependencies, approved local assets and current desktop Chrome.
Run from the repository root. Keep the build on loopback pending rights clearance.

```powershell
npm run prepare:ai
npm run build
npm exec -- vite preview --host 127.0.0.1 --port 4173 --strictPort
```

Open http://127.0.0.1:4173/ and choose **Install model** on Identify after reviewing the displayed bytes.
Choose a photograph and optionally crop it. Click **Identify**. The first request initializes the session,
then runs the pending photo. WASM is the default. To request WebGPU select it before initialization.
Automatic WASM fallback keeps the photo, crop and candidate scope. Cancel during inference disposes
the worker. It does not uninstall the model.

After installation close the browser, stop the preview server and reopen the **same origin** in the same
regular browser profile. Use the exact scheme, host and port. Avoid private browsing. **Remove model**
deletes the optional AI package including partially staged files. The shell and directory stay cached.
A newly opened tab cannot recover offline if the browser has removed the shell itself.

## Packages and updates

The production build creates a service worker and ai-release.json. The worker caches only the application
shell and directory index at setup. The application registers it on Identify. Directory does not initiate
AI installation. The development server serves a five-file release and still needs a live Vite server
for the worker and runtime. Use a production build for offline operation. Restart Vite or rebuild after
restaging assets. A missing package does not block the directory.

The small same-origin release document describes the five [staged files](../../scripts/data/prepare-ai.mjs)
and, in production, the compiled identification worker, runtime module and WASM binary.
It includes the BioCLIP revision, matrix digest, catalogue version, master digest, worker protocol,
file paths, sizes and SHA-256 digests. The displayed byte count is the sum of missing payloads before
HTTP compression. It excludes the application shell, metadata request, transport overhead and storage overhead.
Progress uses received body bytes. The application requests persistent storage and checks the browser's
quota estimate where available. Neither guarantees storage. Eviction and actual write failures remain possible.

The installer streams approved files into Cache Storage under their digests and verifies the stored bytes.
The original JSON pins use parsed, reserialized JSON. The package also checks the exact raw file bytes.
Catalogue and vector validation retains the existing UUID join, dimensions, model revision, unit norms and
Cambodian eligibility checks. The active entry is replaced only after verification. Interrupted downloads
reuse whole verified files. A partial file starts again. A failed update leaves the old active entry in place.
Recheck on reopening Identify or reconnecting. A missing or damaged file requires an approved repair.
The UI offers updates only for a compatible release with different assets. A different model, matrix or
taxonomy requires corresponding approved application pins. Ordinary directory knowledge or gallery changes
do not require a new encoder. New service worker code activates once the previous tabs close.

The inference worker reads the installed package without a network fallback. Cached worker responses retain
cross-origin isolation for ONNX Runtime. The service worker serves only the installed runtime files and listed
shell files. Selected photographs and crops stay in memory. The installer does not cache user files.
Rechecking and initializing the encoder each require reading a large buffer. Devices need working memory
in addition to storage space.

## Checks

```powershell
npm run lint
npm test
npm run build
node scripts/check-offline.mjs "<local JPEG path>"
node scripts/check-browser.mjs --built --gpu "<local JPEG path>"
node scripts/check-crop.mjs "<local JPEG path>"
```

The offline check uses a disposable persistent Chrome profile. It cancels the encoder request, retries,
verifies the advertised byte counts, runs inference, visits a species, closes Chrome, stops the server
and reopens Chrome offline before comparing all five results and displayed scores. It also checks a cropped
prediction and removal. The installer tests use synthetic files for quota errors, interruption, corruption,
missing entries and update recovery. The crop check uses a representative photograph whose scores change
with the test crop. See [BETA-01F](BETA-01F-Browser-Inference.md) for the historical inference baseline.

## Desktop verification

Chrome 159 on Windows with the staged 0.2.2 package reported 343,476,107 payload bytes in eight files.
The storage estimate rose from 559,675 to 344,043,835 bytes. Persistence was declined.
In one production run WASM initialized in 1.81 s online and 1.86 s after offline restart.
The first offline prediction took 1.87 s including 1.72 s of inference. Common Kingfisher ranked first
and the five names and scores matched across the restart. These are observations on one device.

A separate loopback test changed only the serialization of the dataset manifest. It advertised 319 bytes,
rejected a deliberately incorrect replacement, still identified with the previous installation, then
activated the corrected file without requesting the encoder again. No real new weights were tested.
A private Chrome context reported enough space but failed to store the encoder. Regular disposable profiles
worked. Test other engines and physical mobile devices before relying on their storage behaviour.
