# BETA-03A.1 — Khmer bird names

15 December 2026 · Dataset 0.2.2 · Schema 2.0.0 · eBird/Clements v2026

## Coverage

The 711 active species include 633 with verified Khmer primary names, 36 of those with one alternative, and 78 without a displayable Khmer name. The 669 name records preserve the exact owner-v6 page, section, printed number, source binomial and active species UUID. Of the primary matches, 584 have the same scientific name and 49 rely on the existing reviewed v6 crosswalk for historical spelling or taxonomic changes.

The source contains 657 populated main rows and 54 blank additional rows. Of the 657, 633 were accepted and 24 retained below. There are 37 explicit alternatives in the print source, one of them on a held row. The unnumbered line below is separate. The PDF row count and the catalogue count happen to be the same but refer to different sets.

## Source and extraction

The owner supplied *Illustration eBirds of Cambodia 667 with List v6.pdf*, pages 104–147. The master pins its SHA-256 as `0ef46f3281dc2b9783958193b0aa4d10dfba402805a76c46ebb0c99f133707c8`. Keep the PDF private. The earlier [catalogue reconciliation](BETA-01C-Cambodian-Dataset.md) and [migration](BETA-01C.1-eBird-Clements.md) establish the source locators and taxon concepts.

The embedded BCDEEE+KhmerOSbattambang subset uses identity glyph indices. Its ToUnicode mappings lose ligatures and misorder preposed vowels and stacked consonants. For example, ordinary extraction on page 105 no. 17 yields ក្បវរឹ instead of the visible ប្រវឹក. Raw copied text was unsuitable.

1. Read the original PDF glyph indices in content order with pdfminer and pdfplumber. Group by page and the nearest printed row baseline in the Khmer column. Keep the unnumbered line separate. Page and section distinguish repeated numbers, including no. 666 on pages 106 and 131.
2. Compare the subset with [Khmer OS Battambang from Debian](https://packages.debian.org/trixie/all/fonts-khmeros/filelist), fonts-khmeros 5.0-9. Both fonts report version 1.10 (2007) and 730 glyph slots. FontTools confirmed matching compiled outlines for all used positive glyph IDs. No font is bundled with the app.
3. Shape candidate Unicode base letters, subscripts, register shifts and vowels with HarfBuzz. Invert their glyph sequences, consume the longest matching sequences, handle compound stacks and put the sign in គ៌ា in logical order. Reject undecodable or non-round-tripping text. Compare with rendered PDF samples including pages 104, 105, 110, 129, 134 and 144. The full table was checked by glyph sequence, with manual visual spot checks. A matching glyph sequence verifies transcription, not biological identity or linguistic preference.
4. Normalize whitespace and retain NFC. Split only explicit “ ឬ ” (or) separators. Treat the first printed name as preferred and retain the second for search and future detail pages. No translation, transliteration or spelling corrections were supplied. All numbered cells reproduced their printed glyph sequences. No unresolved encoding failures remained.
5. Match each row through the existing source locator, source scientific name and reviewed UUID crosswalk. Keep pending concepts and shared labels out of active names. After earlier splits the PDF already distinguishes Pacific Swift and Cook’s Swift (121/288–289) and Siberian and Amur Stonechats (135/521–522) by separate, exact binomials. These four assignments do not reuse the old parent as a synonym.

## Owner review

The following 24 main rows have readable names withheld from display. Shared labels may be legitimate. Confirm their use for each species. Confirming the occurrence of Northern Forktail or the two whistling-thrushes does not establish which current species should inherit a former parent’s Khmer name.

| Page / no. | Original reference | Khmer as printed | Review reason |
| --- | --- | --- | --- |
| 107 / 58 | Striated Heron (*Butorides striata*) | ក្រាក់អាច់ ឬ ក្រសារតូចស្វាយ | SOURCE_CORRECTION |
| 112 / 133 | Grey-headed Swamphen (*Porphyrio poliocephalus*) | ទោម | pending taxonomy, SPLIT |
| 120 / 258 | Barn Owl (*Tyto alba*) | ខ្លែងស្រាក | pending taxonomy, CONCEPT_CHANGE |
| 121 / 283 | Germain's Swiftlet (*Aerodramus germani*) | ត្រចៀកកាំតូច | pending taxonomy |
| 121 / 290 | House Swift (*Apus nipalensis*) | ត្រចៀកកាំខ្មៅចុងខ្នងស | MERGE |
| 122 / 300 | Pacific Swallow (*Hirundo tahitica*) | ត្រចៀកកាំខ្មៅសមុទ្រ | pending taxonomy |
| 122 / 301 | Red-rumped Swallow (*Cecropis daurica*) | ត្រចៀកកាំកញ្ចឹងកក្រហម | pending taxonomy |
| 122 / 302 | Striated Swallow (*Cecropis striolata*) | ត្រចៀកកាំកញ្ចឹងកខៀវ | pending taxonomy |
| 125 / 338 | Blue-eared Barbet (*Psilopogon duvaucelii*) | ប៉ោលតោកត្រចៀកខៀវ | pending taxonomy |
| 126 / 367 | Black-and-red Broadbill (*Cymbirhynchus macrorhynchos*) | សត្វចំពុះមាស | SPLIT |
| 127 / 379 | Clicking Shrike-Babbler (*Pteruthius intermedius*) | ចាបព្រៃបំពង់កត្នោត | shared Khmer name |
| 128 / 387 | Scarlet Minivet (*Pericrocotus speciosus*) | ចេកទេសធំ | SPLIT |
| 128 / 388 | Large Cuckooshrike (*Coracina macei*) | អល់អែកធំ | pending taxonomy |
| 128 / 389 | Indochinese Cuckooshrike (*Pericrocotus cantonensis*) | អល់អែកស្លាបប្រផេះ | pending taxonomy |
| 134 / 496 | Chestnut-tailed Starling (*Sturnus malabaricus*) | កញ្ជ្រៀចកន្ទុយត្នោត | SPLIT |
| 135 / 515 | Blue Whistling Thrush (*Myophonus caeruleus*) | ពពេចថ្មធំ | SPLIT |
| 135 / 518 | White-crowned Forktail (*Enicurus leschenaulti*) | ពពេចអូរថ្ងាសស | SPLIT |
| 137 / 556 | Blue-and-white Flycatcher (*Elminia albicauda*) | ចាបស៊ីរុយធំខៀវស | pending taxonomy |
| 137 / 560 | Olive-winged Bulbul (*Pycnonotus plumosus*) | ពពេចចុងស្លាបបៃតង | pending taxonomy, SPLIT |
| 140 / 593 | Buff-chested Babbler (*Cyanoderma ambiguum*) | ចាបព្រៃទ្រូងលឿង | pending taxonomy |
| 140 / 595 | Pin-striped Tit-Babbler (*Mixornis gularis*) | ចាបព្រៃទ្រូងលឿងឆ្នូត | pending taxonomy, CONCEPT_CHANGE |
| 140 / 605 | Rufous-throated Fulvetta (*Schoeniparus rufogularis*) | ចាបព្រៃបំពង់កត្នោត | shared Khmer name |
| 144 / 662 | Plain Prinia (*Prinia inornata*) | ចាបដង្កូវ | shared Khmer name |
| 144 / 663 | Brown Prinia (*Prinia polychroa*) | ចាបដង្កូវ | shared Khmer name |

Page 110 between nos. 92 and 93 shows **ខ្លែងត្រចៀកខ្មៅ** without a number or species reference. It is unassigned. The two swallow rows 301–302 share one current UUID. The whistling-thrush parent maps to two present species. The 24 held rows therefore affect 24 current species in total.

The other missing names are the 53 potential species from the empty additional section and Pied Avocet, a later record absent from v6. These 54 species need independent Khmer evidence. The 13 existing pending taxonomy statuses and three unresolved records remain unchanged. Only Herring Gull (144/11) among the unresolved records occurs in v6, with an empty Khmer cell. Little Bee Eater and Pied Fantail are unresolved prototype references. Do not generate names from other languages.

## Reproduction and compatibility

Run from the repository root with the existing AI environment. The link script first reconstructs and checks the entire previous 0.2.1 master digest without names. It copies the same verified matrix to the ignored 0.2.2 package, rebinds its manifest and refreshes only the version and checksums of the optional validated private media manifest. No encoding, ranking or photo processing runs. The original 0.2.1 embedding package is retained.

```powershell
$py = '.\tools\ai\.venv\Scripts\python.exe'
& $py -B scripts/data/validate_catalogue.py
& $py -B scripts/data/link_khmer_release.py
& $py -B tools/ai/species_embeddings.py validate tools/ai/outputs/bioclip2-0.2.2
& $py -B scripts/data/reconcile_cambodia.py
npm run prepare:ai
npm run lint
npm test
npm run build
```

For the independent PDF check use a separate Python environment with pdfplumber 0.11.9, pdfminer.six 20251230 and uharfbuzz 0.57.0. Run `python scripts/data/audit_khmer_pdf.py "path/to/v6.pdf" "path/to/KhmerOSbattambang.ttf"`. The script reads the approved PDF, font, active names and held rows above. It compares printed glyphs after spacing normalization. It writes no catalogue data.

- Master SHA-256 `95e9b7bfa1a72e3636cad1a3b2b4681fe38013a9542fc1735e6bbfacf45c7622`.
- Existing 711 × 768 matrix SHA-256 `31ed97f9a5f504cb74144a81b1e160e090ea5d8dfe7978c1a69be12442ff94a1`.
- Existing INT8 encoder SHA-256 `e2543092c45aa4f9428dfb19d34dca790d189ca1d4d34cb98396cd37a0ffb37b`.

Local Chrome exercised both languages and themes, optional Khmer omission, alternative and historical searches and mobile wrapping. A private image produced five three-name results in WASM. The same session survived navigation and switching eligibility modes. No photographs or new model binaries are tracked. Device fonts can differ. No physical handset or full linguistic review was performed.
