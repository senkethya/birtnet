# Third-party notices

## eBird/Clements v2026 - local review datasets 0.2.0 and 0.2.1

Clements, J. F., P. C. Rasmussen, T. S. Schulenberg, M. J. Iliff, J. A. Gerbracht, D. Lepage, A. Spencer, S. M. Billerman, B. L. Sullivan, M. Smith, and C. L. Wood (2026). [The eBird/Clements checklist of Birds of the World, v2026](https://www.birds.cornell.edu/clementschecklist/download/). Cornell Lab of Ornithology. Authority citation follows Cornell's suggested citation. The integrated file could not be retrieved from this machine.

Actual species data accessed 15 December 2026 from the [eBird taxonomy API](https://api.ebird.org/v2/ref/taxonomy/ebird?version=2026&fmt=csv) and eBird (2026), [alternate common names, 27 October edition](https://support.ebird.org/en/support/solutions/articles/48000804865-bird-names-in-ebird), Sparse sheet. Avibase maintains concept identifiers. Denis Lepage's [Avibase Cambodia checklist](https://avibase.bsc-eoc.org/checklist.jsp?region=KH&list=clements) was a regional cross-check. BirdNet selected the Cambodian subset, preserved historical AviList mappings and added UUIDs, owner-supplied occurrence evidence, review decisions and local AI mappings. No Cornell endorsement is implied.

**Commercial reuse and redistribution are not cleared.** No checklist-specific open licence was identified on the reviewed download and names pages. The [Cornell Lab terms](https://www.birds.cornell.edu/home/terms-of-use/) limit designated downloads to a single personal noncommercial copy, require retention of proprietary notices and generally require written authorization for reproduction, modification, redistribution, reposting or sale outside the narrow educational exception. No such authorization is recorded here. A citation alone does not grant permission. The separate AviList licence covers only its own contribution.

Keep this work private. Before sharing or commercial use, [contact Cornell](https://www.birds.cornell.edu/clementschecklist/contact/) for written confirmation covering use of species facts and identifiers, local transformations, derivative embeddings, web/offline packages and redistribution. Confirm the scope applicable to this development copy as well. Retain the requested citation and original notices. Do not assume downloadable data, individual facts and the compiled checklist have identical rights. See [source checks and open issues](docs/research/BETA-01C.1-eBird-Clements.md).

## Cambodian bird catalogue · dataset 0.1.0

AviList Core Team. 2026. [AviList: The Global Avian Checklist, v2025b](https://doi.org/10.2173/avilist.v2025b). © 2026 AviList Core Team. The taxonomy is licensed under [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

BirdNet adapted 707 species from the [extended checklist](https://www.avilist.org/checklist/v2025b/), selecting English names, scientific names, taxonomic ranks and external identifiers. BirdNet converted these fields to JSON and added permanent UUIDs, slugs, legacy mappings, review flags and Cambodian occurrence categories. The AviList Core Team has not endorsed this adaptation.

The workbook was obtained on 15 December 2026 from a [pinned Birdview mirror](https://github.com/google/birdview/blob/085530d9b1718517132ddfacd38563185a4c05f7/third_party/avilist/AviList-v2025b-10Jun2026-extended.xlsx). Its SHA-256 is `2e1fd3374e23af732b04115b033dd9d97fc53ba275c312d02ef5d12cfb85c988`.

The owner supplied `Illustration eBirds of Cambodia 667 with List v6.pdf` (pages 104–147) for occurrence categories and `birds.json` for prototype references. The [Avibase Cambodia checklist](https://avibase.bsc-eoc.org/checklist.jsp?region=KH) informed regional split decisions. The [dataset documentation](docs/research/BETA-01C-Cambodian-Dataset.md) explains the reconciliation. The [master](data/master/birds.json) records source versions, hashes and row locators.

Retain the AviList attribution, license link and description of changes when sharing the adapted taxonomy. The AviList license does not grant rights to the owner's documents, photographs or model assets.

## Official BioCLIP classification (R12)

BirdNet uses the [Imageomics BioCLIP 2 model](https://huggingface.co/imageomics/bioclip-2) (MIT model card) through a local ONNX conversion and a subset of published [TreeOfLife-200M](https://huggingface.co/datasets/imageomics/TreeOfLife-200M) taxonomy and species vectors (dataset card CC0-1.0). See [R12 provenance](docs/research/R12-Official-BioCLIP-Integration.md). No source photographs accompany these vectors. Separate rights for photographs and the Cambodian catalogue still apply.

Reference implementation and classification logic from [Imageomics pybioclip](https://github.com/Imageomics/pybioclip), version 2.1.6. Its distribution includes the following notice.

MIT License

Copyright (c) 2024-2025 John Bradley

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
