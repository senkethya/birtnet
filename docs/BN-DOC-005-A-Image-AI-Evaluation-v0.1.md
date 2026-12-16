# BirdNet — Image AI investigation and evaluation plan
Document ID: BN-DOC-005-A | Version: 0.1 | Date: 2026-12-14 | Status: draft, experimental model selected, validation pending

## 1. Experimental model selection
The owner selected **BioCLIP 2** (`imageomics/bioclip-2`) as the primary experimental model. **BioCLIP 1** remains a fallback candidate. See the [BETA-01A technical investigation](research/BETA-01A-BioCLIP2-Investigation.md) for the pinned checkpoint, license evidence, reference scoring method, conversion options and proposed device checks.

The first experiment should precompute species text embeddings locally and evaluate an image-only ONNX encoder with ONNX Runtime Web. Start with WASM and evaluate WebGPU separately if needed. Verify preprocessing, taxonomy alignment, numerical parity, memory, offline behavior and performance on real devices before recommending a production artifact. Redistribution and production use require review. No external inference API, training or multiple large model downloads during initial evaluation.

## 2. Inference path
Local image selection → EXIF orientation handling → manual crop → model-specific resize/normalization → inference in a worker where feasible → model-specific raw scores → versioned taxonomy mapping → rank/display → optional local dismissal. Preserve unmapped or outside-catalogue output as uncertain, never map by guessing. If filtering to Cambodian candidates, retain a way to detect out-of-scope inputs; restricted candidate sets can inflate relative scores. Record raw scores, score method and candidate scope.

For BETA-02D, retain raw cosine scores and the top five eligible candidates in their original order. Present the first three, with access to the remaining two. Display 0.734 as 73.4% under “Match score”. This is a change of units only. Scores are independent and need not add to 100%. A calibrated identification confidence would require evidence that a stated probability corresponds to observed correctness on representative labelled examples. No such calibration or reliability bands are assumed here. Display negative values as negative similarity and non-finite or out-of-range values as unavailable. Never change ranking, filter by a display threshold or collect rejection feedback.

## 3. Developer AI Lab
Show exact model revision, package size, runtime/provider, device/browser, input and preprocessed preview, dimensions, initialization/inference times, output label and score, mapped species ID and expected species. Allow a local test record export if needed; exclude raw photos and precise EXIF by default. Test offline with network disabled after asset installation. Keep developer-only diagnostics separate from public UI.

## 4. Baseline evaluation protocol
Start with a proposed 100–200 owner photos with known species if available; a smaller pilot is acceptable but report actual counts. Include common and rare species, lookalikes, male/female/juvenile, partial/poor light, varied distances, potential species when available, and separate non-bird/out-of-scope cases. Use real independently labelled photos, not AI illustrations. Group near-duplicates by individual/encounter or burst; prevent leakage across development/calibration and frozen test sets. Existing pretrained model training overlap may be unknown; disclose it. Record model version, dataset/mapping version, crop policy, expected species ID, label reviewer, case group, device, raw top-five, returned results and timing. Evaluate with and without crop on a paired subset if useful.

Metrics: top-1 and top-5 accuracy among in-scope known birds (report numerator/denominator); per-species and lookalike error analysis; mapping coverage; accepted-result accuracy and coverage at threshold; rejection/false acceptance on non-bird/out-of-scope cases; initialization/download size, median and p95 inference duration, failures and offline success. Report both raw and displayed results. Use held-out validation to calibrate thresholds, then frozen test for final comparison. Record uncertainty and small sample limitations. Compare later models on identical test set and device conditions. Owner approves accuracy and performance gates after baseline; no claimed results yet.

## 5. Feedback loop with birding circle
Initial Beta has no submission backend. Invite testers to voluntarily share feedback and selected photos separately with owner via an agreed private channel. A local export or copyable template is optional future supporting capability, not a new public feature. Do not collect automatically. Ask whether predicted species is correct, wrong or uncertain; request independently known correct species and evidence when appropriate. User confirmation alone is not ground truth; owner/designated reviewers adjudicate. Keep unclear cases separate. Avoid selecting only successes or only errors when estimating accuracy. Keep market feedback separate from evaluation corpus.

Photographs: require contributor to declare ownership and explicitly permit the particular evaluation use; separate opt-in for training, public display or report use. Do not publish or train on evaluation photos by default. Remove sensitive location/EXIF from shared copies when possible; restrict access, record consent, allow deletion requests and document retention before collecting. Ownership declarations do not eliminate infringement risk. Keep private images outside Git. Future upload endpoint needs separate Phase B specification and security review.

## 6. Model decision
Keep first model if sufficiently reliable and usable; if not, analyze crop/preprocessing, taxonomy mapping, score calibration and model coverage before changing weights. Compare an alternative model using the same frozen test set; fine-tune only when evidence shows need and a sufficiently diverse, permissioned dataset exists. Never train on frozen evaluation cases. Publish versioned model/mapping and retain rollback capability. No custom training in Beta.

## 7. Feedback template (manual)
Tester nickname (optional):
Device/browser:
App / model version:
Expected species (or unknown):
Predicted top matches / scores:
Correct / wrong / uncertain:
Crop used? Did identification finish? Approximate time:
What was difficult? Would you use it again?
Optional photo: share only your own photo with explicit permission for private evaluation; training/public use require separate consent.
