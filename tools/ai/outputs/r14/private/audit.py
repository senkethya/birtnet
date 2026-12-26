import sys, json, re, csv
from pathlib import Path
from collections import Counter,defaultdict
sys.path.insert(0,'tools/ai')
import r12 as ref
import numpy as np
out=Path('tools/ai/outputs/r14')
p=out/'private'
read=ref.read
root=ref.HUB/'datasets--imageomics--TreeOfLife-200M/snapshots'/ref.TREE/'embeddings'
for file,digest in ref.FILES.items():
    ref.verify(root/file,digest)
master=read(Path('public/local-ai/birds.json'))
region=read(Path('data/occurrence/cambodia.json'))
names=read(root/'txt_emb_species.json')
vectors=np.load(root/'txt_emb_species.npy',mmap_mode='r')
assert vectors.shape==(768,len(names))
rows,report=ref.map_species(names,master)
assert report==read(ref.OUT/'mapping.json') and rows==read(ref.OUT/'official.json')['rows']
published=np.fromfile(ref.OUT/'official.f32','<f4').reshape(-1,768)
assert np.array_equal(published,vectors[:,[r['index'] for r in rows]].T)
mapped={r['id']:r for r in rows}
pop=read(p/'populations.json')
def normalize(s):
    return re.sub('[^a-z]','',str(s).lower().replace('grey','gray'))
def binomial(i):
    return ' '.join(names[i][0][-2:])
scientific=defaultdict(set)
common=defaultdict(set)
epithet=defaultdict(set)
for i,(lineage,en) in enumerate(names):
    if lineage[2]=='Aves':
        scientific[binomial(i)].add(i)
        common[normalize(en)].add(i)
        epithet[lineage[4],lineage[-1]].add(i)
families={r['id']:r['scientificName'] for r in master['families']}
family={r['id']:families[r['familyId']] for r in master['genera']}
description={'exact':'Unique current Aves binomial accepted by R12','synonym':'Unique verified SAME_CONCEPT alias',
             'ambiguous':'Historical or guide name only; no verified mapping','unsupported':'No current or R12 historical binomial match'}
audit=[]
for b,r in zip(master['species'],report,strict=True):
    uid=b['id']
    assert uid==r['id']
    fam=family[b['genusId']]
    g,e=b['scientificName'].split()
    status=r['status']
    official=mapped.get(uid)
    diagnosis=description[status]
    hits=set()
    evidence='accepted' if official else ''
    if official: hits.add(official['index'])
    elif status=='ambiguous':
        hits.update(scientific[b['scientificName']])
        for n in r['historicHits']: hits.update(scientific[n])
        evidence='legacy or split'
        if r['exact']: diagnosis='Exact spelling held due to non-equivalent historical concept'
    else:
        bycommon=common[normalize(b['englishName'])]
        related=epithet[fam,e]
        hits=bycommon|related
        evidence='common name' if bycommon else 'same family and epithet' if related else 'no lead'
        diagnosis+='; '+('unverified lead only' if hits else 'no distinct row located')
    for idx in hits:
        assert np.isclose(np.linalg.norm(vectors[:,idx]),1,atol=1e-4)
    idx=official['index'] if official else None
    policy=next(k for k in ('verifiedRecorded','potentialOnly','potentialListed','unsupported','unresolved') if uid in region[k])
    audit.append(dict(uuid=uid,english=b['englishName'],scientific=b['scientificName'],family=fam,genus=g,
        occurrence=b['occurrenceStatus'],regionalPolicy=policy,taxonomy=b['taxonomyStatus'],mapping=status,reason=diagnosis,
        officialName=binomial(idx) if official else '',officialLineage=' > '.join(names[idx][0]) if official else '',
        officialCommon=names[idx][1] if official else '',officialIndex=idx,
        evidence=evidence,unapprovedLeads=' | '.join(f"{j}: {' > '.join(names[j][0])} ({names[j][1]})" for j in sorted(hits)) if not official else '',
        publishedRowsFound=len(hits),officialMapped=bool(official),officialAvailable=uid in pop['Official'],
        officialOptional=bool(official and policy in ('potentialOnly','potentialListed')),
        BEncoded=True,BAvailable=uid in pop['B'],V08Encoded=uid in pop['encoded'],V08Available=uid in pop['V08'],matched=uid in pop['shared']))
print(Counter((b['mapping'],b['evidence']) for b in audit))
print(Counter((b['regionalPolicy'],b['officialMapped']) for b in audit))
print([b['english'] for b in audit if not b['publishedRowsFound']])
(p/'audit.json').write_text(json.dumps(audit),encoding='utf8')
