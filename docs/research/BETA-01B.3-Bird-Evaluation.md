# BETA-01B.3 — Cambodian bird identification evaluation

15 December 2026 · BioCLIP 2 · 31 scientific-name candidates · [Evaluation plan](../BN-DOC-005-A-Image-AI-Evaluation-v0.1.md) · [Local inference reference](BETA-01B.2-Local-Inference.md)

**Result.** Against the supplied labels, BioCLIP 2 ranked the expected species first for **104/117 (88.89%)** and in the top five for **112/117 (95.73%)**. Of the 13 first-choice errors, 8 ranked second through fifth and 5 fell below fifth. All errors remain in the denominator.

All 31 folders have mapped species. Every image contributed to the baseline.

## Inputs and label review

The final inventory contained 31 nonempty folders with 117 images (109 JPEG, seven PNG screenshots and one AVIF). Five non-image sidecars were ignored. All images decoded and ran successfully. The image paths and contents hashed identically before and after evaluation. Earlier inventory checks caught a folder rename before inference and the owner added photos to two initially empty folders.

The [experimental mapping](../../tools/ai/evaluation_species.csv) preserves supplied folder labels and assigns fixture UUIDs. Scientific names follow [Avibase Cambodia, IOC World Bird Names 15.2](https://avibase.bsc-eoc.org/checklist.jsp?list=ioc&region=KH). The owner confirmed Annam Prinia, Eastern Marsh Harrier, Burmese Nuthatch and Red-vented Barbet. Normalized spelling and hyphenation include Collared Falconet, Golden-fronted Leafbird, Mountain Fulvetta and Orange-headed Thrush. Black-throated Tit corresponds to the checklist's Black-throated Bushtit.

The owner suggested Yellow-browed Warbler for one image. It ranked first. Removing that tentative label from scoring while retaining the same candidates gives 103/116 (88.79%) top-1 and 111/116 (95.69%) top-5. Scientific-name verification checks nomenclature. The photographs have no independent second review in this experiment.

## Per-species results

| English label | Scientific prompt name | Images | Top-1 | Top-5 |
| --- | --- | ---: | ---: | ---: |
| Annam Prinia | *Prinia rocki* | 1 | 1/1 (100.00%) | 1/1 (100.00%) |
| Asian Green Bee-eater | *Merops orientalis* | 4 | 4/4 (100.00%) | 4/4 (100.00%) |
| Baikal Bush Warbler | *Locustella davidi* | 1 | 1/1 (100.00%) | 1/1 (100.00%) |
| Black-headed Parrotbill | *Paradoxornis margaritae* | 6 | 2/6 (33.33%) | 6/6 (100.00%) |
| Black-throated Sunbird | *Aethopyga saturata* | 5 | 5/5 (100.00%) | 5/5 (100.00%) |
| Black-throated Bushtit | *Aegithalos concinnus* | 6 | 6/6 (100.00%) | 6/6 (100.00%) |
| Blue-tailed Bee-eater | *Merops philippinus* | 5 | 5/5 (100.00%) | 5/5 (100.00%) |
| Brown Prinia | *Prinia polychroa* | 1 | 0/1 (0.00%) | 1/1 (100.00%) |
| Chestnut-headed Partridge | *Arborophila cambodiana* | 8 | 8/8 (100.00%) | 8/8 (100.00%) |
| Collared Falconet | *Microhierax caerulescens* | 1 | 1/1 (100.00%) | 1/1 (100.00%) |
| Collared Owlet | *Taenioptynx brodiei* | 4 | 0/4 (0.00%) | 0/4 (0.00%) |
| Common Kingfisher | *Alcedo atthis* | 3 | 3/3 (100.00%) | 3/3 (100.00%) |
| Davison's Leaf Warbler | *Phylloscopus intensior* | 4 | 4/4 (100.00%) | 4/4 (100.00%) |
| Eastern Marsh Harrier | *Circus spilonotus* | 5 | 5/5 (100.00%) | 5/5 (100.00%) |
| Ferruginous Flycatcher | *Muscicapa ferruginea* | 4 | 4/4 (100.00%) | 4/4 (100.00%) |
| Golden-fronted Leafbird | *Chloropsis aurifrons* | 3 | 3/3 (100.00%) | 3/3 (100.00%) |
| Grey-capped Pygmy Woodpecker | *Yungipicus canicapillus* | 4 | 4/4 (100.00%) | 4/4 (100.00%) |
| Green-eared Barbet | *Psilopogon faiostrictus* | 3 | 3/3 (100.00%) | 3/3 (100.00%) |
| Yellow-browed Warbler | *Phylloscopus inornatus* | 1 | 1/1 (100.00%) | 1/1 (100.00%) |
| Lesser Shortwing | *Brachypteryx leucophris* | 2 | 1/2 (50.00%) | 2/2 (100.00%) |
| Malaysian Plover | *Anarhynchus peronii* | 6 | 6/6 (100.00%) | 6/6 (100.00%) |
| Mountain Fulvetta | *Alcippe peracensis* | 2 | 2/2 (100.00%) | 2/2 (100.00%) |
| Narcissus Flycatcher | *Ficedula narcissina* | 2 | 2/2 (100.00%) | 2/2 (100.00%) |
| Burmese Nuthatch | *Sitta neglecta* | 4 | 4/4 (100.00%) | 4/4 (100.00%) |
| Orange-headed Thrush | *Geokichla citrina* | 4 | 4/4 (100.00%) | 4/4 (100.00%) |
| Red-headed Vulture | *Sarcogyps calvus* | 7 | 7/7 (100.00%) | 7/7 (100.00%) |
| Red-vented Barbet | *Psilopogon lagrandieri* | 2 | 0/2 (0.00%) | 2/2 (100.00%) |
| Rufous-tailed Robin | *Larvivora sibilans* | 5 | 5/5 (100.00%) | 5/5 (100.00%) |
| Sakhalin Leaf Warbler | *Phylloscopus borealoides* | 3 | 3/3 (100.00%) | 3/3 (100.00%) |
| Shikra | *Tachyspiza badia* | 1 | 0/1 (0.00%) | 0/1 (0.00%) |
| Yellow-eyed Babbler | *Chrysomma sinense* | 10 | 10/10 (100.00%) | 10/10 (100.00%) |

Giving each scored species equal weight yields 83.33% top-1 and 93.55% top-5. The headline weights each scored file equally.

## Errors

- **Black-headed Parrotbill** — Yellow-eyed Babbler × 1, Collared Falconet × 1, Mountain Fulvetta × 1, Green-eared Barbet × 1. Expected ranks on misses were 3, 4, 3, 4.
- **Brown Prinia** — Annam Prinia × 1. Expected ranks on misses were 2.
- **Collared Owlet** — Yellow-eyed Babbler × 1, Chestnut-headed Partridge × 3. Expected ranks on misses were 19, 12, 14, 10.
- **Lesser Shortwing** — Rufous-tailed Robin × 1. Expected ranks on misses were 2.
- **Red-vented Barbet** — Green-eared Barbet × 2. Expected ranks on misses were 2, 2.
- **Shikra** — Yellow-eyed Babbler × 1. Expected ranks on misses were 29.

Each row in the private results includes the source-relative path, expected species, ranked top five and their raw cosines, full candidate rank, top-1 and top-5 flags, first minus second cosine, and image inference time. The CSV of misses contains every scored top-1 error. Similarity and margins are uncalibrated. Only observed hit rates are expressed as percentages.

## Protocol and timing

Used one local FP32 model load on the NVIDIA GeForce RTX 4070 Laptop GPU and one text prototype pass for all 31 candidates. Used the same 81 prompts per species, normalization and checkpoint transform as BETA-01B.2. Applied EXIF orientation and the standard resize and center crop without additional manual cropping. Ranked the entire candidate list by cosine, breaking exact ties by input order. No candidate filtering, training, threshold, rejection or remote inference was used. The Python audit guard recorded zero network attempts.

- Model revision `2957b322090f9cb17ae72c71981c7218a28d81e0` with verified SHA-256 `b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef`.
- Mapping SHA-256 `f493c470409f154be2c70409b52ce43039858be5ded28fb48e6f24a76ffa37f3` and image inventory SHA-256 `23b51b7522c740068e5a7f53f6992e5e48ed0100504de788a539985017a3952d`.
- CUDA and model initialization took 4.223 s after file verification. Text preparation took 12.187 s.
- Median image inference was 43.627 ms. Nearest-rank p95 was 51.877 ms across all 117 images, including the first pass. Synchronized timings cover image encoding, normalization, similarity and score transfer. They exclude decoding, preprocessing, sorting and file output.

## Interpretation and reproduction

This closed-set pilot measures agreement with owner labels. Files per species range from one to ten. All 117 files had distinct byte hashes and distinct decoded, orientation-corrected RGB pixels. Five pairs shared a camera filename stem across edits or formats. Multiple edits, screenshots and possible bursts can represent the same encounter. Retaining them all means the sample is not independent. Training overlap is unknown. The experiment cannot establish national catalogue accuracy, unknown-bird rejection or field reliability.

From `tools/ai` with the [existing environment](../../tools/ai/README.md), use a fresh run name. The tool checks the mapping against all folder names and refuses to overwrite an earlier directory.

```powershell
.\.venv\Scripts\python.exe -B -m unittest -v test_identify test_evaluate
.\.venv\Scripts\python.exe -B evaluate.py D:/birdnet-test-data review-run
```

The private run directory `tools/ai/outputs/beta-01b3-31/` contains `candidates.json`, `results.json`, `results.csv`, `incorrect.csv` and `per_species.csv`. These outputs are ignored by Git. The final 31-species run supersedes the provisional 30-candidate run. All 13 tests passed. A separate audit matched the source inventory, both result formats, top-five ordering, margins, correctness flags, error list and per-species counts. The JSON includes full-precision scores and the evaluation metadata.
