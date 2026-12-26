# Research characteristic comparison

Identify one photograph in the local AI Research workspace. **Compare characteristics** appears above the ranked list. Search the 711-species catalogue on either side. The expected species also supplies the expected label for the existing case export. The other side tracks the current winner, including cascade results, until manually selected. **Follow top prediction** restores automatic tracking. Changing the dataset or evidence mode keeps the expected species for the same query.

Read differences as expected minus comparison. A dash indicates unavailable evidence. Zero is a measured value. The BioCLIP rank determines shortlist membership, even if the displayed list is shorter. Eligible species outside retrieval retain their actual original similarity. Independent measurements for them are diagnostic and never create a hybrid score. Catalogue species outside the eligible set have no ranking entry.

- V02 shows the source appearance sentences and the packed prompts from the matching review. The historical assets do not include individual V02 phrase vectors.
- V06 shows active prompts, individual structured facts and grouped regional probes. A per-part difference requires exactly one fact for that appearance and part on each side. All other facts remain available for inspection.
- V06.3 uses the selected bird type template and narrower label where configured and available. In anatomy mode the general bare group is shown for inspection only. Separate group similarities do not change the active characteristic score.
- The reference score uses the current reference representation. With taxonomy or characteristic methods the panel shows the cached five-shot maximum as a diagnostic. Hybrid values come from the existing ranking or the last cumulative cascade stage where computed.

**Copy Markdown** includes the scores, prompts and source text. **Copy JSON** includes the read-only details and UUIDs. Neither action uploads a photograph or contacts ChatGPT. Review owner text before sharing it elsewhere.

## Reproduce locally

From the repository root, with the existing private research assets and Python environment:

```powershell
tools/ai/.venv/Scripts/python.exe -B -X utf8 tools/ai/comparison_prompts.py "$HOME/Downloads/birdnet-traits.json"
npm run dev
```

The helper uses the existing tokenizer and V02 packing routine. It writes only the ignored local file `tools/ai/outputs/comparison/private/prompts.json` with appearance descriptions and prompt audits. The development server serves it on loopback. The client checks its SHA-256 and matches the review digest before displaying text. Unrecognized revisions never borrow another revision's prompt audit. No notes, revision history, paths, embeddings or photos are included. The original files remain unchanged.

## Verification

```powershell
npm test -- tests/characteristicComparison.test.ts
node scripts/check-comparison.mjs
$env:PROMPT_LAB='1'
node scripts/check-research.mjs
```

The dedicated Chrome test uses disposable browser state and a clipboard stub. Original BioCLIP placed Banded Kingfisher #16 first, Blue Pitta #38 second behind Fairy Pitta and Banded Kingfisher #11 at rank 30 behind Ruddy Kingfisher. The last case is a reference photograph used to exercise outside-retrieval display. These are UI checks, not independent accuracy measurements.
