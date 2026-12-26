# R14 · Official BioCLIP weakness and coverage analysis

**The clearest recognition priorities are Chestnut-headed Partridge and Gray-headed Woodpecker.** Four partridge photos and three woodpecker photos defeated all three classifiers even on the same candidate list. The highest-impact coverage priority is *Hydrornis*. Five pitta species have published vectors under historical names but no approved R12 link. This blocks 42 labelled photographs. The apparent Verditer Flycatcher failure needs label review before model research.

## Species to review first

Top-1 cells are hits / labelled hashes under native Cambodian scopes. A dash means no candidate. The rank, Top-5, mean correct cosine and losing margin refer to official BioCLIP. Margin is signed. Small means fewer than five images.

| Species | Official | B | C-V08 | Official Top-5 | Mean rank | Cosine | Mean loss margin | Priority |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Chestnut-headed Partridge | 4/8 | 1/8 | 0/8 | 8/8 | 2.00 | .7455 | −.0111 | Moderate. Two losses each to Scaly-breasted and Orange-necked Partridges. All four survive in Top-5. |
| Gray-headed Woodpecker | 4/7 | 0/7 | 0/7 | 7/7 | 1.43 | .7540 | −.0028 | Moderate. Streak-throated Woodpecker twice and Lesser Yellownape once. Collect additional independent views of these three. |
| Black-throated Sunbird | 3/5 | 4/5 | — | 5/5 | 1.40 | .7358 | −.0064 | Moderate. Both errors were Crimson Sunbird. Compare additional *Aethopyga* examples. |
| Banded Kingfisher | 18/21 | 5/21 | 10/21 | 20/21 | 1.62 | .7518 | −.0366 | Strong overall. Two errors were Ruddy Kingfisher and one Brown-streaked Flycatcher. C-V08 recovered two native misses. |
| Brown Prinia | 0/1 | 0/1 | — | 1/1 | 3.00 | .7278 | −.0309 | Failed, small. Annam Prinia won. One image cannot establish a persistent weakness. |
| Verditer Flycatcher | 9/30 | 9/30 | — | 9/30 | 46.73 | .6630 | −.0945 | Weak by folder label. Review the labels first. |

**Label sensitivity.** All 30 Verditer folder entries remain in the primary figures. A local visual review of all 30 previews showed large soaring birds in 20 images from the SKS_3883–3938 series. One additional distant subject in DSC_0789 could not be verified. No alternative species was inferred. Of 21 official misses, 14 were called Crested Serpent-Eagle. Both official and B got 9/9 on the unflagged perched-bird images, including related frames and RAW/JPEG variants. This is a post-hoc sensitivity check. It does not establish 100% reliability. The case flags, full results and unflagged counts are preserved separately.

**Photograph priorities.** The other Moderate species are Asian Green Bee-eater (3/4), Ruddy Kingfisher (1/2), Small Minivet (1/2) and Lesser Shortwing (1/2). All need more independent encounters. Of 58 officially scorable species with photos, 41 have fewer than five images, including 36 of 49 labelled Strong. The catalogue has 484 available but untested official candidates. Prioritize Blue-winged Pitta, Brown Prinia and the small Moderate groups before interpreting percentages. For Rusty-naped Pitta both mapping evidence and photos are missing.

## Family and genus findings

- **Pittidae** has only 3/8 default candidates. All five *Hydrornis* species are absent. Although the two tested *Pitta* candidates won 16/16, those wins cover only 16 of 58 labelled pitta photographs.
- **Phasianidae** had 9/13 correct species and 13/13 correct families. *Arborophila* had 4/8 correct species, with 6/8 winners in the correct catalogue genus. The independent official genus aggregate was correct on 7/8.
- **Picidae** had 8/11 correct species despite 11/11 correct families and genera. All three species failures were within *Picus*. **Nectariniidae** had 5/7 correct species with the correct genus on all seven.
- **Alcedinidae** had 47/52 correct species, 50/52 correct families and 47/52 correct genera from the species winner. The official family aggregate recovered one more family. *Lacedo* was 18/21 and *Halcyon* 4/5.
- **Muscicapidae** had 24/46 correct species by folder label and 24/25 after the flagged *Eumyias* cases were set aside. The unflagged error was Lesser Shortwing. Only 31/56 catalogue members are default official candidates.
- All 93 families have some default official representation. The group files include all 352 catalogue genera and show missing members, including groups without any labelled photos.

## Pittidae · all eight catalogue species

All eight are recorded and eligible for B. All except Rusty-naped Pitta are eligible for C-V08. The first five lines below are **review leads only**. Each has a real published vector, and none was substituted for the current UUID. Entries use zero-based TreeOfLife columns. A dash denotes unavailable evidence. “No photos” denotes zero tests.

| Catalogue species | Published name and column | Official | B | C-V08 | Interpretation |
| --- | --- | ---: | ---: | ---: | --- |
| Eared Pitta · *Hydrornis phayrei* | *Anthocincla phayrei* 347949 | — | 0/3 | 0/3 | Mapping gap. C reached Top-5 on all three. Small. |
| Rusty-naped Pitta · *H. oatesi* | *Pitta oatesi* 347976 | — | No photos | — | Mapping gap, absent C evidence and no labelled photos. |
| Blue-rumped Pitta · *H. soror* | *Pitta soror* 347981 | — | 0/5 | 5/5 | Mapping gap. C also overpredicts this species on other pittas. |
| Blue Pitta · *H. cyaneus* | *Pitta cyanea* 347961 | — | 8/22 | 0/22 | Mapping gap. B retrieved all 22 in Top-5 but chose Fairy Pitta 12 times. C chose Blue-rumped 21 times. |
| Bar-bellied Pitta · *H. elliotii* | *Pitta elliotii* 347963 | — | 0/12 | 7/12 | Mapping gap. B chose Fairy Pitta eight times. C chose Blue-rumped five times. |
| Blue-winged Pitta · *Pitta moluccensis* | *Pitta moluccensis* 347972 | No photos | No photos | No photos | Available in all three. No retrieval conclusion. |
| Fairy Pitta · *Pitta nympha* | *Pitta nympha* 347975 | 12/12 | 12/12 | 0/12 | C chose Blue-rumped on all 12. |
| Western Hooded Pitta · *Pitta sordida* | *Pitta sordida* 347980 | 4/4 | 4/4 | 1/4 | Small. R12 accepts the binomial. Published common name is Hooded Pitta, so verify taxonomic scope before generalizing. |

Review Blue Pitta and Bar-bellied Pitta first because together they account for 34 blocked cases. The large difference between Blue-rumped and Fairy Pitta performance also makes it important to retain both as comparison targets. No official recognition rate can be assigned to an unmapped species.

## Coverage audit

All 711 UUIDs were reconciled again using the unchanged [R12 rules](R12-Official-BioCLIP-Integration.md). Both pinned global files passed SHA-256 checks. Each of the 604 accepted columns was identical to the staged vector. No approved name lacked its corresponding vector.

| Mapping outcome | Count | Decision |
| --- | ---: | --- |
| Accepted exact | 598 | 605 literal matches minus seven disputed concept identities |
| Accepted historical synonym | 6 | Previously verified SAME_CONCEPT records only |
| Pending | 79 | Seven disputed exact spellings and 72 other historical leads |
| Unsupported under R12 | 28 | No approved current or documented legacy binomial hit |

The “unsupported” group warrants a second look. Within the 28, 23 had unverified common-name hits after case, punctuation and gray/grey normalization. Two more had only a same-family epithet lead (Medium Egret and Pin-striped Tit-Babbler). A common name may identify several rows. Medium Egret's lead even carries the name Plumed Egret. These are review leads only. **Amur Paradise-Flycatcher, Cambodian Laughingthrush and Cambodian Flowerpecker** had no distinct row located by these searches. All three are verified recorded. Investigate taxonomic scope and source coverage before concluding that an equivalent embedding is genuinely absent. No candidate was added.

Regional policy is a separate constraint. Of 604 mapped species, 542 are recorded defaults, 38 require potential mode, 18 have unsupported occurrence and six unresolved occurrence. Thus the 169 unavailable defaults consist of 107 unmapped and 62 mapped outside default scope. Among the 623 recorded targets, 81 lack an accepted mapping. B has 711 stored rows and 623 eligible candidates. C-V08 has 450 encoded records and 405 eligible candidates.

Of 73 folder-labelled images blocked by official coverage, 68 represent ten pending mappings. Besides the four photographed *Hydrornis*, these include Blyth's Paradise-Flycatcher (7), Malaysian Plover (6), Collared Owlet (6), Black-headed Parrotbill (4), Chinese Whistling-Thrush (2) and Shikra (1). Review Collared Owlet carefully because the legacy lead is labelled Sunda Owlet. The other five images are Rufous-tailed Robin, mapped but potential-only under the default policy. None of these 73 cases is an official scoring failure.

## Paired opportunities

Counts below are photographs. Both targets must be available for a pairwise comparison. “Only official” and “all wrong” require all three. A species can have wins and losses on different frames.

| Event | Native | Matched | Species and counts |
| --- | ---: | ---: | --- |
| Only official correct | 21 | 17 | Native → matched counts for Banded Kingfisher 5 → 2 and Yellow-eyed Babbler 1 → 0. Both scopes also include Gray-headed Woodpecker 4, Chestnut-headed Partridge 3, Black-throated Tit 3, Black-backed Dwarf-Kingfisher 2, Red-vented Barbet 2 and Barred Buttonquail 1. |
| B correct, official wrong | 5 | 3 | Both scopes include Asian Green Bee-eater, Stork-billed Kingfisher and Ruddy Kingfisher once each. Native adds Lesser Shortwing and Black-throated Sunbird once each. |
| C-V08 correct, official wrong | 2 | 3 | All Banded Kingfisher. |
| All wrong | 9 | 7 | Four Chestnut-headed Partridges and three Gray-headed Woodpeckers in both scopes. Native adds one Small Minivet and one Banded Kingfisher. |

No species with three available classifiers failed on every labelled photo across all three. Official beat B on 32 native and 28 matched images, including 13 Banded Kingfisher images in each. C-V08 recovered cases that B missed for Blue-rumped and Bar-bellied Pitta outside official coverage. Those are coverage opportunities, not paired official losses.

## Populations and denominators

387 paths produced 322 unique hashes, including 305 seen in R09 and 17 additions. Six prior hashes were absent. One unverified Taigar Flycatcher folder photo was ranked but left unlabelled. The 321 labelled hashes represent 69 species. There were 208 historical overlaps. The paired intersection retained 179 labelled photos across 44 species. Unavailable targets still have predictions in the case file. All 322 queries were run through each classifier in both scopes.

| Scope | Classifier | Scorable | Top-1 hits | Top-1 | Top-3 | Top-5 | Top-10 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Native | Official | 248 | 208 | 83.9% | 90.3% | 91.1% | 91.5% |
| Native | B | 316 | 193 | 61.1% | 75.9% | 81.6% | 87.7% |
| Native | C-V08 | 244 | 37 | 15.2% | 31.6% | 41.8% | 57.8% |
| Matched | Official | 179 | 166 | 92.7% | 98.9% | 99.4% | 100% |
| Matched | B | 179 | 141 | 78.8% | 88.8% | 92.2% | 98.3% |
| Matched | C-V08 | 179 | 34 | 19.0% | 38.0% | 48.0% | 62.6% |

The native percentages have different denominators. Across all 321 labels, official returned the correct species 208 times, missed 40 available targets and could not select 73. Excluding the 21 flagged Verditer images changes its conditional figure to 208/227. Matched results omit those images through coverage alone. The higher matched figure reflects a changed population and candidate list, not a model improvement.

## How to read the results

- The source is the current recursive `D:\birdnet-photos` collection. R09's stored inventory and hash labels were checked against the current folders. Each distinct SHA-256 votes once. Repeats remain listed in the case export. Historical records absent from this collection were not added. Use of frozen or reference-overlap photographs as queries makes this exploratory. No reference vectors, hierarchical filtering or ground-truth-dependent scoring were used. A hash does not distinguish different frames from one encounter.
- Native means recorded Cambodia for each existing classifier. The official set contains 542, B contains 623 and C-V08 contains 405. The matched set is the fixed UUID intersection of all three (355), independent of the image. All queries were ranked even if the target could not be retrieved. No unrestricted global image experiment was run. The global taxonomy was used for coverage inspection.
- All paths use the pinned 768-dimensional BioCLIP 2 INT8 ONNX encoder on CPU. EXIF-oriented RGB and embedded JPEG previews for NEF/CR2 follow the prior inventory conventions. Official uses the installed pybioclip tensor bilinear transform to 224 square. B and C share the validation bicubic shorter-edge resize and center crop. The R09 padded transform is incompatible unless the resulting tensor is identical. These are native ONNX features, not browser WASM timings or FP32 predictions.
- Scoring reused R12 `classify`, R13 `treeRanking` and the existing `rankCandidates`, `speciesRows`, `orderRows` and combined V08 decoder. Native official UUID order and softmax were cross-checked against R13 to 1e-12. The matched softmax uses only the intersection. No cosine is calibrated confidence.
- Per-classifier Top-K, mean rank, reciprocal rank, cosine and margins use photos whose target is available. Blank means inapplicable. `endToEndTop1` also counts absent targets as misses. The signed margin is target cosine minus the best non-target cosine. The winner–runner-up gap is separate. For comparable family/genus accuracy use the catalogue relatives of the top species. Additional official columns use the R12 TreeOfLife ancestor probability sums. These are different questions.
- Strong ≥80%, Moderate ≥50% and <80%, Weak >0% and <50%, Failed 0%. Absent candidates take Unavailable precedence. Untested denotes available species with no labels. The untested file also lists unavailable species with no labels. Small sample means 1–4 photos, a descriptive flag only. Five or more does not establish reliability.

## Verification and local outputs

The [R13 workspace](R13-Official-BioCLIP-Workspace.md) supplied the independent comparison semantics. The R09 inventory was refreshed in a separate ignored folder. Of 322 shared B/C features, 188 came from the compatible inventory-2 cache, ten from identical R09 inputs and 124 required encoding. Official reused four R12 native features and encoded 318. The source files were rehashed after evaluation. Every case retains all original relative paths, label basis, overlap, review status, target metrics, predictions and candidate count.

The ignored output directory is `tools/ai/outputs/r14/`. It contains `coverage.csv`, `unsupported-species.csv` (28), `unmapped-species.csv` (107 including those 28), `weak-species.csv` (Weak and Failed), `untested-species.csv` (all 642 without labels), `pittidae-coverage.csv`, `bySpecies.csv`, `byFamily.csv`, `byGenus.csv`, `classifier-comparison.csv`, `cases.csv` and `summary.json`. V08 in tables means C-V08. CSV rates are fractions. Interpret zero hit counts together with evaluated counts. A blank rate indicates no scorable observations. Only summaries appear in this report.

Local replay from the repository root uses the existing AI environment. Run the private helpers in sequence with Python for `all.py`, Node for `score.mjs`, then Python for `audit.py`, `report.py` and `verify.py` in `tools/ai/outputs/r14/private/`. These helpers and caches remain local. Recheck folder conflicts and review flags if the collection changes. Verification covered all 11 CSV checksums and row counts, 4,266 species records, 1,932 unique case keys, rank-derived Top-K and MRR, margin signs, family and genus totals and matched denominators.
