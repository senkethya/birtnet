# BETA-01C.2 — Cambodian species eligibility

15 December 2026 · Cambodia (KH) · Catalogue 0.2.1 · eBird/Clements v2026

**623 candidates by default, 675 with Include potential species.** All 711 catalogue records, UUIDs, owner occurrence classifications and embedding rows remain intact. A separate, dated [occurrence file](../../data/occurrence/cambodia.json) controls admission to photo identification. The [earlier comparison](BETA-01C.1-eBird-Clements.md) used Avibase. This decision uses eBird directly.

## Reconciliation

The [Cambodia eBird Field Checklist](https://ebird.org/printableList?regionCode=KH) was retrieved on 15 December 2026 for all years, year-round. It lists 655 species plus 174 other taxa. The printable page supplies English names. Each of its 829 distinct labels resolved uniquely against the pinned [eBird v2026 taxonomy](https://api.ebird.org/v2/ref/taxonomy/ebird?version=2026&fmt=csv). The audit excluded 121 broad categories, 50 species-pair entries and three hybrids, following [eBird categories](https://support.ebird.org/en/support/solutions/articles/48000837816-the-ebird-taxonomy). A species code links the regional record to the reviewed catalogue. The audit also verifies both canonical names. BirdNet UUIDs identify the candidates at runtime.

The owner side uses the validated v6 main and additional tables, the subsequent confirmations of Northern Forktail and both whistling-thrushes, and the approved Pied Avocet record. All four are listed by eBird and included by default. These rules describe this local release. Checklist absence alone cannot establish that a bird has never occurred in Cambodia.

| Owner status | eBird species listed | Absent | Default | Extra on opt-in |
| --- | ---: | ---: | ---: | ---: |
| Recorded, mapping resolved | 623 | 23 | 623 | 0 |
| Recorded, review pending | 10 | 2 | 0 | 0 |
| Potential, mapping resolved | 8 | 44 | 0 | 52 |
| Potential, review pending | 0 | 1 | 0 | 0 |
| Total | 641 | 70 | 623 | 52 |

A verified recorded candidate requires a resolved species mapping, a recorded owner entry and a regional eBird species match. For optional predictions, an explicit v6 additional-table entry supports potential status even without a regional sighting. All 52 resolved potential records remain labelled potential. The owner confirmed that the eight listed by eBird must also remain opt-in. No predictions change occurrence or taxonomy.

## Conflicts and exclusions

**25 recorded entries lack a species-level match in the eBird snapshot.** All are excluded in both modes. The numbers refer to the owner's v6 main table.

| No. | Species | No. | Species |
| ---: | --- | ---: | --- |
| 52 | Schrenck's Bittern | 62 | Great-billed Heron |
| 85 | Pallas's Fish-Eagle | 98 | Western Marsh Harrier |
| 100 | Hen Harrier | 107 | Eurasian Sparrowhawk |
| 162 | Jack Snipe | 195 | Dunlin |
| 200 | Indian Skimmer | 243 | Common Cuckoo |
| 266 | Tawny Fish-Owl | 319 | Crested Kingfisher |
| 373 | Rusty-naped Pitta | 505 | Scaly Thrush |
| 511 | Chinese Blackbird | 521 | Siberian Stonechat |
| 527 | Red-flanked Bluetail | 532 | Chinese Vivid Niltava |
| 551 | Blue-throated Flycatcher | 560 | Olive-winged Bulbul |
| 591 | Golden Babbler | 593 | Rufous-fronted Babbler |
| 624 | Yellow-streaked Warbler | 635 | Blyth's Leaf Warbler |
| 665 | Siberian Sand-Plover | | |

**13 mappings are unresolved.** Olive-winged Bulbul and Rufous-fronted Babbler overlap the table above. The other 11 are Gray-headed Swamphen, White-nest Swiftlet, Eastern Barn Owl, Blue-eared Barbet, Oriental Cuckooshrike, Indochinese Cuckooshrike, Pacific Swallow, Eastern Red-rumped Swallow, Pin-striped Tit-Babbler, Blue-and-white Flycatcher and potential Clamorous Reed Warbler. This gives 36 distinct excluded catalogue rows. The three unassigned source records (Herring Gull, Little Bee Eater and Pied Fantail) have no embedding or eligible UUID.

**Eight potential entries appear on eBird.** They are Amur Falcon (additional no. 3), Moustached Hawk-Cuckoo (13), Hill Prinia (28), Eyebrowed Wren-Babbler (33), Orange-breasted Laughingthrush (35), Japanese Thrush (42), Rufous-tailed Robin (44) and Brown-chested Jungle Flycatcher (53). No automatic promotion.

**14 regional species have no BirdNet entry.** They are Budgerigar, Chestnut-vented Nuthatch, Cockatiel, Himalayan Buzzard, Indian Peafowl, Common Shelduck, Fischer's Lovebird, Graylag Goose, Helmeted Guineafowl, Java Sparrow, Mallard, Muscovy Duck, Red-and-green Macaw and Swan Goose. Regional presence alone does not establish a wild population or justify automatic inclusion. No records were added or deleted.

## Implementation and checks

The [reconciliation script](../../scripts/data/reconcile_cambodia.py) checks the owner master and source coverage and emits disjoint UUID groups. Unresolved status takes precedence. The file records the source URL, HTML digest, taxonomy digest, master digest and eBird-only codes. The worker checks compatibility before inference. [Eligibility](../../src/modules/identification/eligibility.ts) defaults to recorded only and fails closed for unknown IDs, incompatible status or pending review. The ranking loop skips excluded rows before accessing their vectors. The original row offset, cosine calculation, stable ordering and five-result limit are preserved.

The optional setting starts unchecked, applies per request and survives a WebGPU retry on WASM. Changing it clears stale matches. The displayed candidate count replaces the old static count. No regional lookup occurs during identification.

To reproduce, retain the original HTML in ignored `tools/ai/outputs/kh-printable.local` and the pinned taxonomy CSV in `tools/ai/outputs/ebird-2026.csv`. Run from the repository root.

```powershell
$py = '.\tools\ai\.venv\Scripts\python.exe'
& $py -B scripts/data/reconcile_cambodia.py
& $py -B scripts/data/validate_catalogue.py
npm run lint
npm test
npm run build
```

The default reconciliation checks the dated file without writing. For a deliberate refresh, review the live source, counts and differences first. Use `--write` only to prepare a new file for review and update the date and coverage expectations with the evidence. HTML formatting changes can affect the raw digest. Keep the [existing distribution restrictions](../../THIRD_PARTY_NOTICES.md).

Synthetic tests assign the highest scores to excluded rows and check that those vectors are never read. In local Chrome, direct queries using the existing vectors excluded Common Cuckoo and Gray-headed Swamphen in both modes. Amur Falcon and Japanese Quail appeared only on opt-in. Pied Avocet appeared in both. One private image exercised both WASM requests in one session at 390 pixels wide. Mode changes cleared results. This was a functional check only.

The existing matrix SHA-256 remains `31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1`. Model, preprocessing and score calculation are unchanged.
