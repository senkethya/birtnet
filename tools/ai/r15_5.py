"""Build a separate research-only package and inventory from the frozen R15.4 arm."""
import argparse
import base64
import csv
import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean

import numpy as np

from r15_4 import BASE, BESRA, OUT as SOURCE, P1, ROOT, TREE, r12, sha, require
from report_r15_4 import read_csv

OUT = ROOT/'r15.5'
R14 = ROOT/'r14'
PIN = '1da56ada5efe824897f7779ee1ccf7502bfc34aa3f946c4af7c2239742c2b38b'
KS = (1,3,5,10,20)


def write(name, data):
    (OUT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8',newline='\n')


def export(name, rows):
    with (OUT/name).open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        for row in rows:
            writer.writerow({k: json.dumps(v,ensure_ascii=False) if isinstance(v,(list,dict)) else v
                             for k,v in row.items()})


def stage():
    OUT.mkdir(exist_ok=True)
    r12.verify(SOURCE/'manifest.json',PIN)
    pins = r12.read(SOURCE/'manifest.json')
    for name,digest in pins['sha256'].items():
        r12.verify(SOURCE/name,digest)
    r12.verify(BASE/'manifest.json','e8ebdf40257e1132be3c73af4f12690b8386a32f0da4f9953c5c23ef20a40bf1')
    r12.verify(P1/'summary.json','f6b464cf365ff419aa24dd037b8d1aba5be2c0e18e37f6b27bece32f70c808fa')
    r12.verify(P1/'manifest.json',r12.read(P1/'summary.json')['sha256']['manifest.json'])
    source = r12.read(BASE/'manifest.json')
    r12.verify(BASE/'official.json',source['sha256']['official.json'])
    r12.verify(BASE/'official.f32',pins['baseSha256'])
    for name,digest in source['inputs'].items():
        r12.verify(R14/name,digest)
    assets = {k.replace(chr(92),'/'):v for k,v in r12.read(R14/'summary.json')['assets'].items()}
    for name in ['public/local-ai/encoder.onnx','tools/ai/outputs/r14/private/images.json',
                 'tools/ai/outputs/v08/private/v08.json']:
        r12.verify(r12.ROOT/name,assets[name])
    catalogue = SOURCE/'besra'
    master = r12.read(catalogue/'master/birds.json')
    release = r12.read(catalogue/'master/manifest.json')
    region = r12.read(catalogue/'occurrence/cambodia.json')
    require(region['masterSha256']==release['masterSha256'],'Regional mismatch')
    birds = {s['id']:s for s in master['species']}
    policy = {uid:g for g in ['verifiedRecorded','potentialListed','potentialOnly','unsupported','unresolved']
              for uid in region[g]}
    base = r12.read(BASE/'official.json')
    generated = r12.read(P1/'manifest.json')
    require(base['model']==generated['model']==r12.MODEL and base['tree']==generated['tree']==r12.TREE,'Revision')
    profiles = r12.read(SOURCE/'profiles.json')
    records = [{**r,'source':'published'} for r in base['rows']] + profiles['verified']['rows']
    matrix = (BASE/'official.f32').read_bytes() + (SOURCE/'verified.f32').read_bytes()
    require(len(records)==len(birds)==711 and {r['id'] for r in records}==birds.keys()==policy.keys(),'UUID')
    require(Counter(r['source'] for r in records)==dict(published=674,VERIFIED_SYNONYM=1,generated_canonical=36),
            'Unapproved representation')
    indices = [r['index'] for r in records if r['index'] is not None]
    require(len(indices)==len(set(indices))==675 and 351642 not in indices,'Index conflict')
    for name,digest in r12.FILES.items():
        r12.verify(TREE/name,digest)
    global_matrix = np.load(TREE/'txt_emb_species.npy',mmap_mode='r')
    prompts = {r['id']:r for r in generated['rows']}
    rows, provenance = [],[]
    for i,r in enumerate(records):
        uid = r['id']
        b = birds[uid]
        col = r['index']
        raw = matrix[3072*i:3072*(i+1)]
        require(abs(np.linalg.norm(np.frombuffer(raw,dtype='<f4'))-1)<1e-6,'Invalid vector')
        if col is None:
            require(r['source']=='generated_canonical' and sha(raw)==prompts[uid]['sha256'],'Generated drift')
        else:
            require(raw==global_matrix[:,col].tobytes(),'Official vector drift')
        if uid==BESRA:
            require(policy[uid]=='potentialListed' and b['occurrenceStatus']=='POTENTIAL' and col==340984,'Besra')
        if r['source']=='VERIFIED_SYNONYM':
            require(b['scientificName']=='Tachyspiza badia' and col==340938 and policy[uid]=='verifiedRecorded','Shikra')
        row = dict(id=uid,scientificName=b['scientificName'],index=col,lineage=r['lineage'],
                   source=r['source'],policy=policy[uid])
        rows.append(row)
        provenance.append(dict(**row,english=b['englishName'],offset=i,sha256=sha(raw),
                               prompts=prompts[uid]['prompts'] if col is None else []))
    export('representation-provenance.csv',provenance)
    write('baseline.json',dict(version='R15.5',model=r12.MODEL,tree=r12.TREE,scale=base['scale'],rows=rows))
    (OUT/'baseline.f32').write_bytes(matrix)
    for path in ['master/birds.json','master/manifest.json','occurrence/cambodia.json']:
        (OUT/path).parent.mkdir(exist_ok=True)
        (OUT/path).write_bytes((catalogue/path).read_bytes())
    images = r12.read(R14/'private/images.json')
    write('cache.json',[dict(photoSha256=x['sha256'],officialVectorSha256=sha(base64.b64decode(x['O']))) for x in images])
    files = ['baseline.json','baseline.f32','cache.json','representation-provenance.csv',
             'master/birds.json','master/manifest.json','occurrence/cambodia.json']
    manifest = dict(version='R15.5',status='staged research only',profile='R15.4 verified + Besra correction',
        model='imageomics/bioclip-2',revision=r12.MODEL,tree=r12.TREE,treeFiles=r12.FILES,
        encoderSha256=assets['public/local-ai/encoder.onnx'], precision='INT8 ONNX',
        preprocessing=dict(input='RGB float32 /255',resize='bilinear antialias',shape=[1,3,224,224],
                           mean=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711]),
        catalogue=release,mappingVersion='R15.4 verified',mappingManifestSha256=PIN,
        mappingSourceSha256=pins['sha256']['profiles.json'],baseSha256=pins['baseSha256'],
        suffixSha256=pins['sha256']['verified.f32'],generated={k:generated[k] for k in
            ['generator','templates','publishedParity','dependencies','checkpoint','tokenizer']},
        format='711 x 768 little-endian float32',published=675,experimental=36,
        eligibility=dict(recorded=625,includingPotential=675,defaultPolicy='verifiedRecorded',
                         optional=['potentialOnly','potentialListed'],excluded=['unsupported','unresolved']),
        scoring=dict(scale=base['scale'],method='eligible unit dot product, stable descending, filtered softmax',
                     ancestors='sum species probabilities above 1e-9 using source lineage'),
        evaluation=dict(r14=source['inputs'],images=assets['tools/ai/outputs/r14/private/images.json'],
                        cases=pins['sha256']['cases.csv'],replay=pins['sha256']['replay.json'],
                        v08=assets['tools/ai/outputs/v08/private/v08.json']),
        sha256={name:sha((OUT/name).read_bytes()) for name in files})
    write('manifest.json',manifest)
    print(manifest['sha256'],sha((OUT/'manifest.json').read_bytes()))

def classify_status(name, eligible, generated, count, errors):
    if not eligible:
        return 'Unavailable or ineligible'
    if not count:
        return 'Untested'
    if name in ('Terpsiphone affinis','Terpsiphone incei','Myophonus caeruleus','Myophonus flavirostris'):
        return 'Taxonomic identification uncertainty'
    if count < 5:
        return 'Insufficient evaluation photographs'
    if generated and errors > count/2:
        return 'Weak experimental representation'
    return 'Observed recognition errors' if errors else 'No observed errors'


def stats(rows):
    valid = [x for x in rows if x['rank']]
    n = len(valid)
    wins = sum(x['rank']==1 for x in valid)
    result = dict(photos=len(rows), evaluated=n, unavailable=len(rows)-n, correct=wins, errors=n-wins)
    for k in KS:
        hits = sum(x['rank']<=k for x in valid)
        result[f'hits{k}'] = hits
        result[f'top{k}'] = hits/n if n else None
        result[f'allTop{k}'] = hits/len(rows) if rows else None
    for key in ('rank','cosine','winnerCosine','scoreGap'):
        result['mean'+key[0].upper()+key[1:]] = mean(x[key] for x in valid) if valid else None
    result['mrr'] = mean(1/x['rank'] for x in valid) if valid else None
    return result


def report():
    manifest = r12.read(OUT/'manifest.json')
    for key,digest in manifest['sha256'].items():
        r12.verify(OUT/key,digest)
    r12.verify(SOURCE/'cases.csv',manifest['evaluation']['cases'])
    r12.verify(R14/'coverage.csv',manifest['evaluation']['r14']['coverage.csv'])
    labels = {x['sha256']:x for x in read_csv(SOURCE/'cases.csv')
              if x['method']=='verified' and x['corrected']=='True' and x['scope']=='native'}
    birds = {r['uuid']:r for r in read_csv(R14/'coverage.csv')}
    mappings = {r['id']:r for r in r12.read(OUT/'baseline.json')['rows']}
    r12.verify(OUT/'replay.json','96eff3f4e774159ad557fe69dc6300e7f96b63d93bd73ac2e5ba5bc6a8d80d99')
    replay = r12.read(OUT/'replay.json')
    cases = []
    for q in replay['results']:
        label = labels[q['sha256']]
        require(label['uuid']==q['uuid'] and label['rank']==str(q['rank'] or ''),'Replay mismatch')
        winner, best = q['top20'][0]
        rank = q['rank']
        shortlist = [dict(id=i,english=birds[i]['english'],cosine=v) for i,v in q['top20']]
        cases.append(dict(**{k:label[k] for k in ('sha256','photo','uuid','english','scientific','group',
                                                'reviewFlag','splitReview','status')},
                          rank=rank,cosine=q['cosine'],winnerId=winner,winner=birds[winner]['english'],
                          winnerCosine=best,scoreGap=q['cosine']-best if rank else None,
                          **{f'inTop{k}':bool(rank and rank<=k) for k in KS},top20=shortlist))
    require(Counter(x['group'] for x in cases)==dict(unflagged=300,flagged=21,unresolved=1),'Partitions')
    export('cases.csv',cases)
    primary = [x for x in cases if x['group']=='unflagged']
    flagged = [x for x in cases if x['group']=='flagged']
    views = dict(primary=primary, flagged=flagged, splitExcluded=[x for x in primary if x['splitReview']=='False'])
    totals, recovery, confusion = [], [], []
    for view,rows in views.items():
        totals.append(dict(view=view,**stats(rows)))
        errors = [x for x in rows if x['status']=='incorrect']
        for k in KS[1:]:
            retained = sum(x['rank']<=k for x in errors)
            recovery.append(dict(view=view,k=k,errors=len(errors),retained=retained,
                                 fraction=retained/len(errors) if errors else None,
                                 outside=len(errors)-retained,ceilingHits=totals[-1]['correct']+retained,
                                 ceilingAll=totals[-1][f'allTop{k}']))
        pairs = defaultdict(list)
        for x in errors:
            pairs[x['uuid'],x['winnerId']].append(x)
        for (uid,winner),group in pairs.items():
            confusion.append(dict(view=view,uuid=uid,english=birds[uid]['english'],competitorId=winner,
                                  competitor=birds[winner]['english'],count=len(group),
                                  targetScores=[x['cosine'] for x in group],
                                  competitorScores=[x['winnerCosine'] for x in group],
                                  photos=[x['sha256'] for x in group]))
    require([totals[0][f'hits{k}'] for k in KS]==[254,288,293,295,295] and totals[0]['evaluated']==295,
            'Baseline drift')
    inventory = []
    for uid,mapping in mappings.items():
        b = birds[uid]
        sample = [x for x in primary if x['uuid']==uid]
        info = stats(sample)
        opponents = Counter(x['winner'] for x in sample if x['status']=='incorrect')
        rivals = Counter(x['top20'][int(x['rank']==1)]['english'] for x in sample if x['rank'])
        eligible = mapping['policy']=='verifiedRecorded'
        status = classify_status(b['scientific'],eligible,mapping['index'] is None,len(sample),info['errors'])
        inventory.append(dict(**{k:b[k] for k in ('uuid','english','scientific','family','genus')},
            representation=mapping['source'],publishedIndex=mapping['index'],policy=mapping['policy'],
            vectorAvailable=True,eligible=eligible,optionalEligible=eligible or mapping['policy'].startswith('potential'),
            v08Encoded=b['V08Encoded'],v08R14Available=b['V08Available'],researchStatus=status,
            smallSample=0<len(sample)<5,flagged=sum(x['uuid']==uid for x in flagged),
            splitReview=sum(x['splitReview']=='True' for x in sample),
            mostFrequentCompetitors=[name for name,n in rivals.items() if n==max(rivals.values())],
            strongestRivals=dict(rivals),
            losses=dict(opponents),**info))
    export('bySpecies.csv',inventory)
    export('untested-species.csv',[r for r in inventory if not r['photos']])
    export('weak-species.csv',[r for r in inventory if r['errors']])
    export('failed-cases.csv',[r for r in cases if r['status']=='incorrect'])
    export('shortlist-recovery.csv',recovery)
    export('confusion-pairs.csv',confusion)
    export('summary.csv',totals)
    summary = dict(version='R15.5',manifestSha256=sha((OUT/'manifest.json').read_bytes()),
                   maxSoftmaxDifference=replay['maxDelta'],totals=totals,shortlist=recovery,
                   speciesStatus=dict(Counter(r['researchStatus'] for r in inventory)),
                   observedErrors=sum(bool(r['errors']) for r in inventory),
                   untestedEligible=sum(r['eligible'] and not r['photos'] for r in inventory),
                   unresolved=1,sha256={p.name:sha(p.read_bytes()) for p in sorted(OUT.glob('*.csv'))})
    write('summary.json',summary)
    print(totals[0],summary['speciesStatus'],summary['observedErrors'])


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action',choices=('stage','report'))
    (stage if parser.parse_args().action=='stage' else report)()
