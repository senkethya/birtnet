# AI-A06.2A — Characteristic coverage and research editor

This development-only workspace uses the frozen Original V02 six as its base. The owner-supplied staging envelope bound 24 additional draft rows to unique, exact current scientific names. No synonym substitution, fuzzy matching, split-parent assignment, new UUID or occurrence change was needed.

## Initial coverage

30 bound, 28 eligible under the default policy, 6 reviewed, 6 encoded. The 24 additions remain unreviewed. No potential, ambiguous or unmatched rows. The master lists Crested Kingfisher and Rusty-naped Pitta as recorded, but the regional policy marks both unsupported. They remain editable and excluded from identification and encoding. Western Hooded Pitta matches *Pitta sordida* directly. Eared Pitta matches *Hydrornis phayrei* and starts with neither text nor reference evidence.

| Canonical name | Scientific identity | Permanent UUID | Review | Default policy |
|---|---|---|---|---|
| Black-backed Dwarf-Kingfisher | *Ceyx erithaca* | dac458cd-899d-4228-980e-b8740ca49966 | approved | eligible |
| Banded Kingfisher | *Lacedo pulchella* | 8bd542ab-5591-4641-bacf-f5c157a8bd45 | approved | eligible |
| Stork-billed Kingfisher | *Pelargopsis capensis* | bdf83bd2-f475-46a3-90f0-49913aeb93dd | approved | eligible |
| Blue Pitta | *Hydrornis cyaneus* | d7261a84-0c54-4e87-aabf-501f90ff3c09 | approved | eligible |
| Bar-bellied Pitta | *Hydrornis elliotii* | d4ee1126-7fb5-4c7b-8b6e-9c8c03cff96e | approved | eligible |
| Fairy Pitta | *Pitta nympha* | a8bfbe53-63f7-479d-8f5a-12218afdb0ce | approved | eligible |
| Eared Pitta | *Hydrornis phayrei* | b3f45ec6-a2a6-4841-ac56-c1c74ac3fcb1 | draft | eligible |
| Common Kingfisher | *Alcedo atthis* | 17cf733f-d2ec-4969-bc2f-47f2da37891d | draft | eligible |
| Blue-eared Kingfisher | *Alcedo meninting* | 4d659009-8660-4a38-b488-486a29453c36 | draft | eligible |
| Ruddy Kingfisher | *Halcyon coromanda* | 3c921dc3-7b16-46e2-9f3a-8f42129459c9 | draft | eligible |
| White-throated Kingfisher | *Halcyon smyrnensis* | d0d1fd40-1187-4022-b8c5-fe68a8ed86c8 | draft | eligible |
| Black-capped Kingfisher | *Halcyon pileata* | e567eee4-1384-4bbc-90ff-2490d3b84d29 | draft | eligible |
| Collared Kingfisher | *Todiramphus chloris* | 726f3a57-5809-46ab-a525-5d57983f5bc5 | draft | eligible |
| Crested Kingfisher | *Megaceryle lugubris* | 57ada8f0-f278-4281-95d2-e3dde169bb3c | draft | unsupported |
| Pied Kingfisher | *Ceryle rudis* | 208fb156-783c-448a-b824-7ee9a8a0e001 | draft | eligible |
| Rusty-naped Pitta | *Hydrornis oatesi* | 746da661-f388-41e3-9862-10d887a653b5 | draft | unsupported |
| Blue-rumped Pitta | *Hydrornis soror* | 27ca75bb-2c3b-4efc-bc9a-1416d148a387 | draft | eligible |
| Blue-winged Pitta | *Pitta moluccensis* | f544d7ef-4cfb-4b95-ab27-dd17e691f68e | draft | eligible |
| Western Hooded Pitta | *Pitta sordida* | f4fd93f2-fe19-4cd1-8211-15ac7c02c194 | draft | eligible |
| Collared Babbler | *Gampsorhynchus torquatus* | a4351ba4-ad3c-423a-b872-418af9008b22 | draft | eligible |
| White-throated Rock-Thrush | *Monticola gularis* | 9a235da1-21d2-4dae-aea3-1c4741dc4a7e | draft | eligible |
| White-cheeked Laughingthrush | *Pterorhinus vassali* | 1b207e0c-cb2f-493d-8c54-f5804f6b4999 | draft | eligible |
| Black-throated Laughingthrush | *Pterorhinus chinensis* | a5c6072c-8f86-4aca-8e4b-e76edecb58f8 | draft | eligible |
| Oriental Bay-Owl | *Phodilus badius* | 5852bbfa-8333-4a7d-b69f-b3fa81a56b68 | draft | eligible |
| Long-tailed Broadbill | *Psarisomus dalhousiae* | e79ceeff-bb37-4e65-b671-f938041fb891 | draft | eligible |
| Dusky Broadbill | *Corydon sumatranus* | 2f44d843-3b50-4c6f-832f-a120ce698bce | draft | eligible |
| Black-and-buff Woodpecker | *Meiglyptes jugularis* | 51e5f826-e6de-4da8-b512-8821e9b23a4b | draft | eligible |
| Red-billed Scimitar-Babbler | *Pomatorhinus ochraceiceps* | ac9e53a1-9f84-451b-bb01-a7041b7462b0 | draft | eligible |
| Chestnut-headed Partridge | *Arborophila cambodiana* | e8c13617-73fb-4037-a3e5-d926abb5a400 | draft | eligible |
| Cambodian Laughingthrush | *Garrulax ferrarius* | 479c08a8-3e57-4bd5-a064-3065610b03a8 | draft | eligible |

## Local review

Use the existing dependencies in PowerShell at the repository root. The private stage is already prepared here. Preparation is repeatable with the same inputs and refuses to overwrite changed content.

```powershell
Set-Location D:\birtnet
.\tools\ai\.venv\Scripts\python.exe -B tools/ai/a06_editor.py
npm run dev -- --host 127.0.0.1
```

Open `/research/identify` on the printed local origin. Use the same scheme, host, port and browser profile to retain local storage. Keep the development server private.

1. Choose a result row or focus the species button and press Enter. The selected investigation shows names, available reference previews and active encoded text. The review section also works without a photograph. Catalogue species includes all 711 UUIDs. View details opens a separate tab. Sorting and weight changes retain an explicit selection.
2. The editor always stages against **Original V02**. Switching the active dataset only changes the inspection and scoring context. The displayed characteristic cosine and rank use active text vectors across eligible candidates with coverage, with taxonomy rank breaking ties. Draft text never supplies scores. Missing reference and characteristic evidence are separate. P02 keeps the existing Top-20, equal-weight, five-shot maximum configuration available under Joint hybrid. It averages only present channels. Historical fixed-slot joint modes require both enhancements.
3. Edit the sentence lists and sources. Leave unknown groups empty. Save draft retains an unapproved revision. Personal observations stay separate unless copied to General, which records owner attribution. Mark reviewed explicitly approves the displayed text for research after checking descriptive content and attribution. Review factual quality and rights yourself. The app checks structure, not accuracy. Nothing writes to production.
4. Export complete backup after saving changes. Keep the JSON private. The backup has base hashes, complete encoder-shaped entries and UUID-keyed history with original observations and revision times. Unmodified sources remain in the immutable seed. Import backup validates catalogue identities, history and the full snapshot. An import cannot replace divergent saved histories. Export both versions and resolve differences manually in a separate browser profile if necessary. A browser storage reset can erase local edits. Use one editing tab at a time.
5. To encode after explicit review, use the downloaded backup unchanged. If the browser renamed it, point the command to that exact file.

```powershell
Set-Location D:\birtnet
.\tools\ai\.venv\Scripts\python.exe -B tools/ai/a06_editor.py --encode "$HOME\Downloads\birdnet-traits.json"
```

Only changed, eligible approved entries reach the local text encoder. No eligible changes is a stop condition. Existing V02 packing preserves whole sentences within each group, verifies actual token IDs and refuses oversized sentences. It uses the same normalized group and pooled aggregation. No browser text model or server is involved.

6. Use **Load and activate encoded package** to choose the printed `tools/ai/outputs/ai-a06-2a/private/V02-<digest>.json`. Activation checks the complete backup digest against the current snapshot, package integrity, version, BioCLIP revision and checkpoint hash, approved UUID coverage and unit vectors. Use only packages generated locally. Hashes detect corruption, they do not authenticate a publisher. The package overlays Original V02 and retains existing image references. Loading is explicit and session-local. Editing later preserves existing active scores. Re-export and encode the latest snapshot before loading a replacement. Switching back to a historical dataset or reloading requires explicit reactivation.

## Integrity and scope

The Vite development route serves only the pinned stage on loopback in addition to historical research assets. Browser storage is scoped by base version and source checksum with revisions indexed by catalogue UUID. The supplied envelope digest is `e5d29941486fedb981dbd70315abd21ea60dbabf9c01a3dc6b07ba9b23b4a761`. The resulting stage digest is `0ad9bb3967bcab4f6bdff83e1804413a49fea54503c3632a1666d4f078af65d6`. Changed private inputs require a deliberate new seed and compatibility review. Keep backups out of the source tree or under ignored private storage.

Checked existing checkpoint, ONNX, Original V02, six-species browser bundle, cached image archive and previous AI-A04.2, AI-A04.3 and AI-A06.1 case digests. No owner descriptions were approved or encoded, no new evaluation was run and no material was fetched from cited websites.

## Verification commands

```powershell
.\tools\ai\.venv\Scripts\python.exe -B -m unittest discover -s tools/ai
npm run lint
npm run build
npm test -- --no-file-parallelism
node scripts/check-research.mjs
node scripts/check-browser.mjs --built (Import-Csv tools/ai/outputs/ai-a03-1/split.csv)[38].path
git diff --check
```

The parity tests require the historical private fixtures. Browser verification uses disposable local Chrome storage. The optional synthetic package check uses an isolated test backup with a synthetic sentence in place of all Eared Pitta text. Its synthetic approval is confined to that fixture. No real approval is needed to verify the encoder path.
