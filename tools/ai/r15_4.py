"""Freeze R15.4 taxonomy and stage deltas independently of all image scores."""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path

import numpy as np

import r15_3 as prior
from r15_3 import ROOT, BASE, INPUT, CONFIG, PINS, TREE, r12, require, sha
from audit_ebird import audit, API_SHA
from validate_catalogue import release_metadata

OUT = ROOT/'r15.4'
P1 = ROOT/'r15.3'
BESRA = '843a6303-2035-4e5f-a724-cfe2e1df3eb9'
V = 'VERIFIED_SYNONYM'
H = 'HISTORICAL_COMPATIBLE'
A = 'AMBIGUOUS_SHARED_ANCESTOR'
G = 'GENERATED_REQUIRED'
CORNELL = 'https://www.birds.cornell.edu/clementschecklist/'
SOURCES = {
    'Shikra': CORNELL+'updates-and-corrections-october-2024/',
    'Owlet': 'https://avibase.bsc-eoc.org/species.jsp?avibaseid=BD6F35612B009315',
    'Paradise': CORNELL+'introduction/updateindex/overview-august-2015/2015-updates-corrections/',
    '2026': CORNELL+'updates-and-corrections-october-2026/',
}
# Scientific names are lookup keys only within the SHA-pinned UUID review.
# None means keep P1. The owlet conflict is tested in an isolated arm only.
RULES = {
    'Chalcites minutillus': (H,343091,'Little label and retained epithet fit mainland birds. Pied was included historically.'),
    'Hierococcyx sparverioides': (H,343137,'Large label and nominate lineage retained. Bock’s and Penan are outside this pool.'),
    'Porphyrio poliocephalus': (A,None,'Purple parent versus distinct Black-backed taxon. No unique gray-headed class.'),
    'Anarhynchus mongolus': (A,None,'Former Mongolian parent overlaps represented Tibetan Sand-Plover.'),
    'Anarhynchus alexandrinus': (H,342125,'Kentish label and epithet preserved with separate dealbatus and nivosus rows. Older limits uncertain.'),
    'Butorides atricapilla': (H,350423,'Historical Striated complex includes Asian Little Heron. Single regional representative.'),
    'Ardea intermedia': (A,None,'Plumed label points to another split daughter.'),
    'Apus pacificus': (A,None,'Fork-tailed parent overlaps Cook’s Swift in the catalogue.'),
    'Tyto javanica': (H,351846,'Eastern class includes the continental concept. Later island boundary changes prevent exact status. Regionally excluded.'),
    'Taenioptynx brodiei': (A,None,'Former brodiei includes mainland Collared. Sunda label conflicts. Diagnostic probe only.'),
    'Tachyspiza badia': (V,340938,'Clements 2024 transferred all six subspecies including poliopsis. v2026 retains one species.'),
    'Psilopogon cyanotis': (A,None,'Scientific name now associated with Black-eared despite Blue-eared label.'),
    'Cymbirhynchus macrorhynchos': (H,345066,'2026 Myanmar split retains mainland Cambodian birds in the named species.'),
    'Terpsiphone affinis': (A,None,'Indian-labelled paradisi cannot be uniquely assigned to Blyth’s.'),
    'Terpsiphone incei': (A,None,'Same former Asian complex. No distinct incei row or defensible exclusive allocation.'),
    'Delichon lagopodum': (A,None,'Siberian label on urbicum cannot disambiguate Western versus pre-split scope.'),
    'Horornis canturians': (A,None,'borealis may denote Korean Bush Warbler. Label alone is insufficient.'),
    'Microtarsus melanocephalos': (H,348260,'Prefer matching epithet and Black-headed label over atriceps. Separate Andaman row, unresolved historical limits.'),
    'Pycnonotus plumosus': (H,348363,'Retained mainland concept after Barusan split. Regionally excluded.'),
    'Pycnonotus conradi': (H,348334,'Old Streak-eared label includes continental conradi before Ayeyarwady separation. Experimental only.'),
    'Mixornis gularis': (A,None,'Striped label does not resolve the reassigned Pin-striped and Bold-striped populations.'),
    'Cyanoderma rufifrons': (A,None,'Multiple competing Rufous-fronted and Buff-chested concepts.'),
    'Schoeniparus castaneceps': (H,347688,'Matching Rufous-winged label and epithet, no competing Black-crowned member here. Potential only.'),
    'Napothera danjoui': (H,347714,'Nominate Short-tailed concept retained apart from Myanmar Naung Mung. Potential only.'),
    'Garrulax ferrarius': (G,None,'No ferrarius row. White-necked parent and occupied Black-hooded are unsuitable.'),
    'Gracupica floweri': (H,348622,'Former Pied Myna complex included Siamese, the only regional daughter here. Broad historical probe.'),
    'Sturnia malabarica': (H,348689,'Chestnut-tailed label and retained epithet. Malabar split outside regional set.'),
    'Muscicapa dauurica': (H,346848,'Documented latirostris name reversal, but reassignment of siamensis and umbrosa limits certainty.'),
    'Cyornis sumatrensis': (A,None,'Tickell’s scientific identity conflicts with Indochinese label.'),
    'Cyornis brunneatus': (H,346942,'Same mainland Brown-chested name and epithet. Old Nicobar inclusion possible outside Cambodia.'),
    'Enicurus sinensis': (H,346740,'Pre-2026 White-crowned represented Northern, Malayan and Javan. Only Northern in this catalogue.'),
    'Myophonus caeruleus': (A,None,'Blue parent overlaps both Cambodian species. Matching epithet does not resolve bill type.'),
    'Myophonus flavirostris': (A,None,'Blue parent shared with Chinese. Keep independent Yellow-billed vector.'),
    'Larvivora akahige': (H,346746,'Japanese mainland concept retained separately from Izu island birds. Potential only.'),
    'Saxicola maurus': (A,None,'Siberian complex risks overlap with stejnegeri in catalogue.'),
    'Dicaeum cambodianum': (G,None,'No distinct cambodianum. Fire-breasted row occupied.'),
    'Cinnyris ornatus': (H,347079,'Old Olive-backed class included mainland Ornate. Other daughters absent from this catalogue.'),
}


def save(name, data):
    path = OUT/name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf8', newline='\n')


def table(name, rows):
    with (OUT/name).open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        for row in rows:
            writer.writerow({k:json.dumps(v,ensure_ascii=False) if isinstance(v,(dict,list)) else v
                             for k,v in row.items()})


def occurrence(master, region, index):
    birds = {r['id']:r for r in master['species']}
    bird = birds[BESRA]
    require(index[BESRA]==340984 and bird['scientificName']=='Tachyspiza virgata' and
            bird['occurrenceStatus']=='RECORDED' and BESRA in region['verifiedRecorded'], 'Besra identity')
    change = dict(id=BESRA, scientificName=bird['scientificName'], englishName='Besra', index=340984,
                  before='RECORDED', after='POTENTIAL', prior='verifiedRecorded', staged='potentialListed',
                  source='Owner R15.4 Cambodian correction. No global absence inference.')
    table('occurrence-changes.csv',[change])
    bird['occurrenceStatus'] = 'POTENTIAL'
    bird['occurrenceEvidence'] = dict(sourceId='owner-r15.4',status='POTENTIAL',
                                      ebirdCode=bird['externalReferences']['ebirdCode'])
    master['sources'].append(dict(id='owner-r15.4',authority='BirdNet owner',title=change['source']))
    region['verifiedRecorded'].remove(BESRA)
    region['potentialListed'] = sorted(region['potentialListed']+[BESRA])
    region['masterSha256'] = release_metadata(master)['masterSha256']
    save('besra/master/birds.json',master)
    save('besra/master/manifest.json',release_metadata(master))
    save('besra/occurrence/cambodia.json',region)


def freeze():
    OUT.mkdir(exist_ok=True)
    r12.verify(INPUT/CONFIG,PINS[CONFIG])
    r12.verify(BASE/'manifest.json','e8ebdf40257e1132be3c73af4f12690b8386a32f0da4f9953c5c23ef20a40bf1')
    r12.verify(P1/'summary.json','f6b464cf365ff419aa24dd037b8d1aba5be2c0e18e37f6b27bece32f70c808fa')
    for key,digest in r12.read(BASE/'manifest.json')['sha256'].items():
        r12.verify(BASE/key,digest)
    for key in ('manifest.json','extension.f32','embedding-provenance.json'):
        r12.verify(P1/key,r12.read(P1/'summary.json')['sha256'][key])
    master = r12.read(BASE/'master/birds.json')
    audit(master)
    region = r12.read(BASE/'occurrence/cambodia.json')
    pack = r12.read(BASE/'official.json')
    records = r12.read(INPUT/CONFIG)['records']
    held = {r['speciesId'] for r in r12.read(BASE/'diff.json') if r['decision']=='held'}
    prior.validate(master,region,pack['rows'],records,held)
    require(set(RULES)=={r['scientificName'] for r in records},'Decision scope')
    for name,digest in r12.FILES.items():
        r12.verify(TREE/name,digest)
    names = r12.read(TREE/'txt_emb_species.json')
    matrix = np.load(TREE/'txt_emb_species.npy',mmap_mode='r')
    index = {r['id']:r['index'] for r in pack['rows']}
    require(matrix[:,list(index.values())].T.tobytes()==(BASE/'official.f32').read_bytes(),'Base drift')
    used = set(index.values())
    decisions, recovered = [], []
    for r in records:
        name = r['scientificName']
        status, selected, reason = RULES[name]
        probe = 351642 if name=='Taenioptynx brodiei' else None
        candidate = selected or probe
        leads = r['publishedCandidates']
        for lead in leads:
            lineage, common = names[lead['index']]
            require(lineage[2]=='Aves' and ' > '.join(lineage)==lead['lineage'] and
                    common==lead['common'] and ' '.join(lineage[-2:])==lead['name'],name)
        if name=='Tachyspiza badia':
            require(r['regionalPolicy']=='verifiedRecorded' and names[selected][0][-2:]==['Accipiter','badius']
                    and names[selected][1]=='Shikra','Shikra')
        if candidate:
            require(candidate not in used and candidate in {l['index'] for l in leads},'Collision or unreviewed row')
            used.add(candidate)
            vector = matrix[:,candidate]
            require(vector.shape==(768,) and abs(float(np.linalg.norm(vector))-1)<1e-6,'Vector')
            recovered.append(vector.tobytes())
        decisions.append(dict(id=r['speciesId'],englishName=r['englishName'],scientificName=name,
            ebirdCode=r['ebirdCode'],policy=r['regionalPolicy'],classification=status,
            selectedIndex=selected,isolatedProbeIndex=probe,sourceLabel=names[candidate] if candidate else None,
            offset=len(recovered)-1 if candidate else None,sha256=sha(recovered[-1]) if candidate else None,
            candidates=leads,reason=reason,reviewSources=r['sourceUrlsFromR152']))
    occurrence(master,region,index)
    save('mapping-decisions.json',decisions)
    table('mapping-decisions.csv',decisions)
    (OUT/'historical.f32').write_bytes(b''.join(recovered))
    paths = ['mapping-decisions.json','historical.f32','besra/master/birds.json','besra/master/manifest.json',
             'besra/occurrence/cambodia.json','occurrence-changes.csv']
    save('freeze.json',dict(version='R15.4',model=r12.MODEL,tree=r12.TREE,ebird=API_SHA,sources=SOURCES,
                            sha256={p:sha((OUT/p).read_bytes()) for p in paths}))
    print(Counter(r['classification'] for r in decisions),sha((OUT/'freeze.json').read_bytes()))


def controls():
    # Run the full pinned upstream list, verifying its exact source before evaluating any template.
    r12.verify(INPUT/'templates.py',PINS['templates.py'])
    import runpy
    templates = runpy.run_path(str(INPUT/'templates.py'))['openai_imagenet_template']
    prior.TEMPLATES = [t('{c}') for t in templates]
    prior.OUT = OUT/'p3'
    prior.OUT.mkdir(parents=True,exist_ok=True)
    prior.generate(experimental=True)
    (OUT/'controls.csv').write_bytes((prior.OUT/'controls.csv').read_bytes())
    print('Full template count',len(templates),'P3 byte-identical to P1:',
          (prior.OUT/'extension.f32').read_bytes()==(P1/'extension.f32').read_bytes())


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('stage',choices=['freeze','controls'])
    args = parser.parse_args()
    (freeze if args.stage=='freeze' else controls)()
