# BETA-01C.1 — eBird/Clements v2026 migration

15 December 2026 · Local review release 0.2.1 · Schema 2.0.0

## 0.2.1 update · Pied Avocet

On 15 December 2026 the owner approved Pied Avocet (*Recurvirostra avosetta*, pieavo1, avibase-C73ED2F5) as recorded in Cambodia. [Avibase Cambodia](https://avibase.bsc-eoc.org/checklist.jsp?region=KH&list=clements) lists it as rare/accidental. The [10 December 2026 report](https://asianspeech.net/rare-pied-avocet-recorded-for-the-first-time-in-cambodias-koh-kapik-ramsar-site/) documents the first sighting at Koh Kapik Ramsar Site in Koh Kong. This is a site record. No precise national first-observation date is assigned.

BirdNet UUID `b83a0629-968b-4522-9bec-879ba531cf98` has independent occurrence evidence and no v6 predecessor. The 711 species comprise 658 recorded and 53 potential, across 352 genera. This addition reduces the regional comparison gap below from 24 to 23 species. All previous species and 710 UUID-linked vectors were retained byte-for-byte. Only the new species required text encoding.

The active package is `tools/ai/outputs/bioclip2-0.2.1`, with 711 × 768 FP32 values. Use this path for current validation instead of the historical 0.2.0 commands below. Matrix SHA-256 `31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1`. The [current manifest](../../data/master/manifest.json) holds the updated master digest. The static UI label remains unchanged.

## Historical 0.2.0 migration

**Incomplete source verification.** BirdNet has adopted eBird/Clements v2026. Cornell's [integrated checklist](https://www.birds.cornell.edu/clementschecklist/download/) and its [CSV](https://www.birds.cornell.edu/clementschecklist/wp-content/uploads/2026/11/eBird-Clements_v2026_integrated-checklist-October-2026.csv) and [Excel](https://www.birds.cornell.edu/clementschecklist/wp-content/uploads/2026/11/eBird-Clements_v2026_integrated-checklist-October-2026.xlsx) links returned HTTP 403 from this machine. The integrated file has not been inspected. The migration uses two official Cornell releases with matching species coverage. Direct comparison with the integrated file and clearance for redistribution remain open. Do not publish the catalogue, derived package or local web build.

## Evidence and method

- [Official eBird taxonomy API, version 2026](https://api.ebird.org/v2/ref/taxonomy/ebird?version=2026&fmt=csv) provides the default English names, scientific names, species codes, orders, families and taxonomic sequence. Select only category `species`. SHA-256 `383f59e7c52b41c3826201bf22861e4876e12bbcae77696e38b3668095d1eaf4`.
- [Cornell's common names release](https://support.ebird.org/en/support/solutions/articles/48000804865-bird-names-in-ebird) links the [27 October workbook](https://cornell.box.com/s/fjp112mh25nlvbyr1p28r9ya7nriblls). Its Sparse tab supplies the Avibase concept identifier in bio_concept_code. SHA-256 `989a1c4e9524c6b0fb3b8a69f99bad98f80706cd183e934bc620c6dd24e70e62`.
- [Cornell's 2026 overview](https://www.birds.cornell.edu/clementschecklist/introduction/updateindex/october-2026/) explains concept identity. The two downloads agree on all 11,201 species codes, English names, binomials, families and orders, with 11,201 distinct concept IDs. This does not verify every subspecies or range in the integrated file.
- [BETA-01C](BETA-01C-Cambodian-Dataset.md) remains the historical 0.1.0 baseline. The 707 history entries retain old UUIDs, names, slugs, genus references, occurrence and review states, timestamps, AviList sequence, concept IDs and original Cornell codes. Unchanged source references stay on active rows. Changed records also archive their original evidence. Do not flatten this history into exact synonyms.

Of 707 old concepts, 695 matched Cornell species by concept ID. One of those matched a South American species that the old Cambodian record had incorrectly referenced. **694 UUIDs remain active** and 13 remain historical. The 16 newly assigned species UUIDs produce 710 active species in 351 genera, 93 families and 25 orders. All 53 potential entries retain their classification. Recorded entries increase from 654 to 657 through three two-target splits. All 657 main rows, 54 additional rows and four prototype locators remain accounted for.

For unchanged concepts 118 standard English names changed. Six scientific names changed with UUIDs retained. Chestnut, Yellow-breasted, Little and Black-faced Buntings moved to Schoeniclus. Black-headed and Red-headed Buntings moved to Melophus. Slugs remain stable on unchanged records. Names, eBird codes and taxonomic order are external attributes.

## Concept decisions

These relationships describe differences between the old catalogue and the new authority. Some splits predate 2026. The targets below are Cambodian selections, not a list of every daughter worldwide. See the [Cornell 2026 changes](https://www.birds.cornell.edu/clementschecklist/updates-and-corrections-october-2026/) and [Cambodia regional check](https://avibase.bsc-eoc.org/checklist.jsp?region=KH&list=clements).

| Previous mapping | Active selection | Evidence or remaining issue |
| --- | --- | --- |
| Purple Swamphen | Gray-headed Swamphen, purswa3 | Main no. 133, Robson differs. The old purswa code is a group. |
| Striated Heron | Little Heron, strher1 | [Cornell 2025 split](https://www.birds.cornell.edu/clementschecklist/updates-and-corrections-october-2025/). Reassign v6 no. 58 to Old World Butorides atricapilla. The old UUID still identifies South American B. striata, strher2, in history. |
| Fork-tailed Swift | Pacific Swift, fotswi and Cook's Swift, cooswi1 | Restore separate main rows 288 and 289. |
| House Swift | Little Swift, y00960 | House, houswi1, is a subordinate group reporting to the merged species. |
| Eastern Barn Owl | Eastern Barn Owl, eabowl1 | Concept ID differs despite identical code. Earlier regional assignment remains under review. |
| Black-and-red Broadbill | Black-and-red Broadbill, barbro3 | Excludes Ayeyarwady. Old code barbro1 is a combined category. |
| Scarlet Minivet | Scarlet Minivet, scamin1 | No. 387 agrees with Pericrocotus speciosus. The old P. flammeus now identifies Orange Minivet. Fills the previously missing code. |
| Olive-winged Bulbul | Olive-winged Bulbul, olwbul9 | Excludes Barusan. Cambodian occurrence needs review. |
| Pin-striped Tit-Babbler | Pin-striped Tit-Babbler, sttbab1 | The concept ID differs despite identical code. Retain a review flag. |
| Chestnut-tailed Starling | Chestnut-tailed Starling, chtsta2 | Old code y00824 also covered Malabar Starling. |
| White-crowned Forktail | Northern Forktail, whcfor4 | Owner confirmed Enicurus sinensis for no. 518. No Javan or Malayan occurrence inferred. |
| Blue Whistling Thrush | Chinese Whistling-Thrush, bluwht1 and Yellow-billed Whistling-Thrush, bluwht2 | Owner confirmed both recorded. Chinese is Myophonus caeruleus (black bill), Yellow-billed is M. flavirostris. No. 515 names the broader parent. One PDF locator and two independent owner-backed occurrence entries avoid duplicating the source row. |
| Siberian Stonechat | Siberian Stonechat, sibsto1 and Amur Stonechat, stonec7 | Restore separate main rows 521 and 522. |

### Cambodian Flowerpecker

No correction required. Dicaeum cambodianum, fibflo3, avibase-8C11AB08, retains UUID `ef3b85d1-ea41-4910-b232-2891380fce66` and recorded status from page 131 no. 666. The same printed number on page 106 belongs to Brown Booby. [Cornell's 2023 split](https://www.birds.cornell.edu/clementschecklist/introduction/updateindex/october-2023/updates-and-corrections/) separated Cambodian Flowerpecker from the wider Fire-breasted complex. Today's Fire-breasted Flowerpecker D. ignipectus, fibflo1, is a separate species, page 131 no. 452.

## Gaps and review queue

The 15 December [Avibase Cambodia snapshot](https://avibase.bsc-eoc.org/checklist.jsp?region=KH&list=clements) contained 685 concepts. 661 overlap (650 recorded and 11 potential). No promotion or removal was made solely from that regional source.

- **24 regional concepts absent from BirdNet** warrant evidence review before adding. They are Green-tailed Sunbird, Himalayan Shortwing, Himalayan Buzzard, Chestnut-vented Nuthatch, Chinese Blue Flycatcher, Greenish Warbler, White Stork, Javan Forktail, Stripe-breasted Woodpecker, Indian Pied Starling, Western Yellow Wagtail, Lemon-rumped Warbler, Common Shelduck, Greater Necklaced Laughingthrush, Eurasian Goshawk, Pale Martin, Pied Stilt, Pied Avocet, Common Quail, Water Rail, Himalayan Bluetail, Common Ringed Plover, Malayan Hawk-Cuckoo and Everett's White-eye.
- **Seven recorded entries absent from that snapshot** are Tawny Fish-Owl, Eurasian Sparrowhawk, Olive-winged Bulbul, Blue-throated Flycatcher, Northern Forktail, Chinese Whistling-Thrush and Red-flanked Bluetail. The owner explicitly confirmed Northern Forktail and Chinese Whistling-Thrush. The other 42 non-overlapping BirdNet entries are potential.
- The **11 potential overlaps** are Moustached Hawk-Cuckoo, Amur Falcon, Hill Prinia, Chinese Bush Warbler, Gray-crowned Warbler, Eyebrowed Wren-Babbler, Orange-breasted Laughingthrush, Japanese Thrush, Zappey's Flycatcher, Brown-chested Jungle Flycatcher and Rufous-tailed Robin.
- **13 active mappings under review** are Gray-headed Swamphen, White-nest Swiftlet, Eastern Barn Owl, Blue-eared Barbet, Oriental Cuckooshrike, Indochinese Cuckooshrike, Clamorous Reed Warbler, Pacific Swallow, Eastern Red-rumped Swallow, Olive-winged Bulbul, Pin-striped Tit-Babbler, Rufous-fronted Babbler and Blue-and-white Flycatcher. See the source decision field in each record. Three unassigned rows remain Herring Gull, Little Bee Eater and Pied Fantail. They have no vectors.

## Local verification and reproduction

The [master manifest](../../data/master/manifest.json) records canonical SHA-256 `d8817cf5a89b917f3b38adff6ab6f879ec4ccf2bdd4178e3fb87f4e717353b5c`. The locked BioCLIP 2 revision and 81 scientific-name prompts are unchanged. The existing GPU generator recomputed a candidate batch, then the final package used 708 freshly generated rows matched by UUID and scientific name plus two freshly encoded inputs for Little Heron and Chinese Whistling-Thrush. The obsolete Striated Heron row was discarded. The first two-input attempt required detaching tensors. It succeeded under inference mode. No old 0.1.0 vectors were imported.

The ignored `tools/ai/outputs/bioclip2-0.2.0` package contains 710 × 768 FP32 values in UUID order, 2,181,120 bytes, 710 unique vector hashes, maximum norm error 1.20e-7. Matrix SHA-256 `beaacd3fe2740a88c6fea44a4d9a1180f09ab2fefd0d62fbadad1cb990c63910`. Raw manifest SHA-256 `4d1ddcc7640b1eda7f3d3c048c94b25f12658e897d8360deb8d31aebfa21f8a5`. Browser JSON pins use compact JSON.stringify serialization, distinct from raw file and canonical master checksums.

Use the existing [AI environment](../../tools/ai/README.md) from the repository root. The optional independent source audit needs the two pinned official inputs saved as `tools/ai/outputs/ebird-2026.csv` and `tools/ai/outputs/ebird-names-2026.xlsx`. A changed upstream digest requires review.

```powershell
$py = '.\tools\ai\.venv\Scripts\python.exe'
& $py -B scripts/data/validate_catalogue.py
& $py -B scripts/data/audit_ebird.py
& $py -B -m unittest discover -s tools/ai
& $py -B tools/ai/species_embeddings.py validate tools/ai/outputs/bioclip2-0.2.0
# Optional independent full regeneration to a new folder
& $py -B tools/ai/species_embeddings.py generate tools/ai/outputs/bioclip2-0.2.0-rebuild
```

On a fresh machine use the standard generation command with the release folder name if it does not exist, then verify pins before local staging with `npm run prepare:ai`. Keep generated files out of Git. Historical BETA-01D/E parity reports and five-photo comparisons refer to the previous 707-row package and require the corresponding old catalogue. They were not rerun.

The source audit, independent history comparison with commit 54ba7ab, 31 Python tests, seven Vitest tests, lint, typecheck and build passed. Local Chrome loaded all 545,280 values and both whistling-thrush names through the data repository. No image inference or accuracy study was performed. UI changes are excluded, so the existing static load label still says 707. Staging and data checks use 710. See [licensing limits](../../THIRD_PARTY_NOTICES.md) before sharing.
