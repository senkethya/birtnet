"""Build R14 exports without editing any catalogue, model, embedding or source."""
from pathlib import Path
import csv,json,statistics,collections,hashlib
from collections import Counter,defaultdict
out=Path('tools/ai/outputs/r14')
p=out/'private'
def read(name):
    return json.loads((p/(name+'.json')).read_text(encoding='utf8'))
def dump(name,rows):
    with (out/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
def mean(values):
    valid=[x for x in values if x is not None]
    return round(statistics.mean(valid),8) if valid else None
def freq(rows):
    return ' | '.join(f'{name} ({count})' for name,count in Counter(rows).most_common(5))
def category(available,n,wins):
    if not available:return 'Unavailable'
    if not n:return 'Untested'
    if not wins:return 'Failed'
    if wins/n<.5:return 'Weak'
    if wins/n<.8:return 'Moderate'
    return 'Strong'
queries=read('images')
scores=read('scores')
birds={b['uuid']:b for b in read('audit')}
pop=read('populations')
models=['Official','B','V08']
scopes=['native','matched']
assert len(queries)==len(scores)==len(set(q['sha256'] for q in queries))
inv=list(csv.DictReader((p/'dataset-inventory.csv').open(encoding='utf8')))
paths=defaultdict(list)
for f in inv:
    if f['origin']=='current':paths[f['sha256']].append(f['photo'])
cases=[]
grouped=defaultdict(list)
paired=defaultdict(dict)
for q in queries:
    uid=q['target']; b=birds[uid] if uid else dict(english='',scientific='',family='',genus='',officialMapped=False); h=q['sha256']
    name=Path(q['photo']).name
    flag='unresolved folder' if not uid else ''
    if b['english']=='Verditer Flycatcher':
        if name=='DSC_0789.NEF':flag='uncertain distant bird'
        if name.startswith(('SKS_38','SKS_39')):flag='conflicting subject; owner review'
    for scope in scopes:
        run=scores[h][scope]
        for model in models:
            order=run[model]
            assert all(x[1]>=y[1] for x,y in zip(order,order[1:]))
            pred=birds[order[0][0]]
            ranks={key:i+1 for i,(key,val) in enumerate(order)}
            rank=ranks.get(uid)
            target=order[rank-1][1] if rank else None
            lead=order[0][1]; rival=order[int(rank==1)]
            def first(field):
                return next((i+1 for i,(key,_) in enumerate(order) if birds[key][field]==b[field]),None)
            def aggregated(level,depth):
                if model!='Official' or not b['officialMapped']:return None
                full=' '.join(b['officialLineage'].split(' > ')[:depth])
                return run[level].index(full)+1 if full in run[level] else None
            row=dict(scope=scope,classifier=model,uuid=uid,english=b['english'],scientific=b['scientific'],
                family=b['family'],genus=b['genus'],sha256=h,photo=q['photo'],allPaths=' | '.join(paths[h]),copies=len(paths[h]),
                reviewFlag=flag,labelBasis=q['basis'] if uid else 'unresolved',historicalPartitions=q['partitions'],Bcache=q['cache'],
                candidates=len(order),available=bool(rank) if uid else None,rank=rank,correctCosine=target,
                top1=None if not rank else rank==1,top3=None if not rank else rank<=3,
                top5=None if not rank else rank<=5,top10=None if not rank else rank<=10,
                reciprocalRank=1/rank if rank else None,predicted=pred['english'],predictedId=pred['uuid'],
                predictedFamily=pred['family'],predictedGenus=pred['genus'],winnerCosine=lead,
                bestOther=birds[rival[0]]['english'],bestOtherCosine=rival[1],
                targetMargin=target-rival[1] if rank else None,topTwoGap=lead-order[1][1],
                correctFamilyRank=first('family'),correctGenusRank=first('genus'),
                officialFamilyRank=aggregated('family',5),officialGenusRank=aggregated('genus',6),
                officialSoftmax=run['probs'][rank-1] if model=='Official' and rank else None,
                top10Names=' | '.join(birds[k]['english'] for k,_ in order[:10]),
                top10Cosines=' | '.join(str(v) for k,v in order[:10]))
            cases.append(row)
            if not uid: continue
            for key in ('family','genus','uuid'):
                grouped[scope,model,key,b[key]].append(row)
            paired[scope,h][model]=row

def metrics(rows):
    valid=[r for r in rows if r['available']]
    wins=[r for r in valid if r['top1']]
    lost=[r for r in valid if not r['top1']]
    stats=dict(labelled=len(rows),evaluated=len(valid),absent=len(rows)-len(valid),correct=len(wins),
        **{f'top{k}':mean(r[f'top{k}'] for r in valid) for k in (1,3,5,10)},
        meanRank=mean(r['rank'] for r in valid),MRR=mean(r['reciprocalRank'] for r in valid),
        meanCosine=mean(r['correctCosine'] for r in valid),meanWinMargin=mean(r['targetMargin'] for r in wins),
        meanLossMargin=mean(r['targetMargin'] for r in lost),mostFrequentErrors=freq(r['predicted'] for r in lost),
        familyTop1=mean(r['correctFamilyRank']==1 for r in valid),genusTop1=mean(r['correctGenusRank']==1 for r in valid),
        endToEndTop1=mean(r['rank']==1 for r in rows),
        officialAggregateFamilyTop1=mean(r['officialFamilyRank']==1 for r in valid if r['classifier']=='Official'),
        officialAggregateGenusTop1=mean(r['officialGenusRank']==1 for r in valid if r['classifier']=='Official'))
    checked=[r for r in valid if not r['reviewFlag']]
    stats.update(reviewFlagged=sum(bool(r['reviewFlag']) for r in rows),unflaggedEvaluated=len(checked),
                 unflaggedCorrect=sum(r['top1'] for r in checked),unflaggedTop1=mean(r['top1'] for r in checked))
    return stats
species=[]; totals=[]; groups={'family':[],'genus':[]}
for scope in scopes:
    for model in models:
        members=set(pop[model if scope=='native' else 'shared'])
        prefix=dict(scope=scope,classifier=model,candidates=len(members))
        totals.append({**prefix,**metrics([r for r in cases if r['uuid'] and r['scope']==scope and r['classifier']==model])})
        for uid,b in birds.items():
            rows=grouped[scope,model,'uuid',uid]
            m=metrics(rows)
            assert all(r['available']==(uid in members) for r in rows)
            species.append(dict(**prefix,uuid=uid,english=b['english'],scientific=b['scientific'],family=b['family'],genus=b['genus'],
                available=uid in members,category=category(uid in members,len(rows),m['correct']),
                smallSample=0<len(rows)<5,**m))
        for key in groups:
            for name in sorted({b[key] for b in birds.values()}):
                ids={b['uuid'] for b in birds.values() if b[key]==name}
                rows=grouped[scope,model,key,name]
                groups[key].append(dict(**prefix,group=name,family=birds[sorted(ids)[0]]['family'],
                    species=len(ids),availableSpecies=len(members&ids),testedSpecies=len({r['uuid'] for r in rows if r['available']}),
                    **metrics(rows)))
lookup={(r['scope'],r['classifier'],r['uuid']):r for r in species}
comparisons=[]
for scope in scopes:
    for uid,b in birds.items():
        summary={k:b[k] for k in ['uuid','english','scientific','family','genus']}
        rows=grouped[scope,'Official','uuid',uid]
        summary.update(scope=scope,photos=len(rows),needsMorePhotos=len(rows)<5)
        for model in models:
            r=lookup[scope,model,uid]
            for key in ('reviewFlagged','unflaggedEvaluated','unflaggedCorrect','unflaggedTop1','available','category','correct','top1','top3','top5','top10','meanRank','MRR','meanCosine','meanWinMargin','meanLossMargin','mostFrequentErrors','familyTop1','genusTop1'):
                summary[model+'_'+key]=r[key]
        sets=[paired[scope,r['sha256']] for r in rows]
        for key,good,bad in [('officialOnly',['Official'],['B','V08']),('BbeatsOfficial',['B'],['Official']),
                ('V08beatsOfficial',['V08'],['Official']),('officialBeatsB',['Official'],['B']),
                ('officialBeatsV08',['Official'],['V08']),('allWrong',[],models),('allRight',models,[])]:
            valid=[d for d in sets if all(d[k]['available'] for k in good+bad)]
            summary[key]=sum(all(d[k]['top1'] for k in good) and all(not d[k]['top1'] for k in bad) for d in valid) if valid else None
        comparisons.append(summary)
        if scope=='native':
            b.update(photos=len(rows),smallSample=0<len(rows)<5,officialCategory=summary['Official_category'])
            b.update({k:v for k,v in summary.items() if '_' in k})
coverage=list(birds.values())
slices={'coverage':coverage,'unsupported-species':[b for b in coverage if b['mapping']=='unsupported'],
        'unmapped-species':[b for b in coverage if not b['officialMapped']],
        'weak-species':[b for b in coverage if b['officialCategory'] in ('Failed','Weak')],
        'untested-species':[b for b in coverage if not b['photos']],
        'pittidae-coverage':[b for b in coverage if b['family']=='Pittidae'],
        'bySpecies':species,'byFamily':groups['family'],'byGenus':groups['genus'],
        'classifier-comparison':comparisons,'cases':cases}
for name,rows in slices.items():
    dump(name,rows)
def digest(file):
    with file.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
for h,files in paths.items():
    for path in files:
        assert digest(Path('D:/birdnet-photos')/path)==h
assert len(cases)==len(queries)*6
assert len(species)==711*6
for s in totals:
    print(s['scope'],s['classifier'],s['evaluated'],s['correct'],s['top1'],s['top3'],s['top5'],s['top10'])
summary=dict(reviewFlags=Counter(r['reviewFlag'] for r in cases if r['scope']=='native' and r['classifier']=='Official' and r['reviewFlag']),files=sum(len(v) for v in paths.values()),unique=len(paths),labelled=sum(bool(q['target']) for q in queries),
    unresolved=[q['photo'] for q in queries if not q['target']],historicalOverlap=sum(bool(q['partitions']) for q in queries),
    species=len(set(q['target'] for q in queries if q['target'])),cache=Counter(r['cache'] for r in queries),
    revision='2957b322090f9cb17ae72c71981c7218a28d81e0',tree='5f2dc493b3dc0e544438a04038ab15faa646b749',
    mappings=Counter(b['mapping'] for b in coverage),evidence=Counter(b['evidence'] for b in coverage),
    coverage=Counter(b['officialCategory'] for b in coverage),nativeTested=Counter(b['officialCategory'] for b in coverage if b['photos']),
    thresholds='Strong >=0.80, Moderate >=0.50, Weak >0, Failed 0; Unavailable before Untested. Small n is 1–4.',
    methods='Native R12 recorded and B and V08 independent. Matched intersection 355. Rates are fractions over available labels except endToEndTop1.',
    totals=totals,comparison={scope:{key:sum(r[key] or 0 for r in comparisons if r['scope']==scope)
        for key in ['officialOnly','BbeatsOfficial','V08beatsOfficial','officialBeatsB','officialBeatsV08','allWrong','allRight']} for scope in scopes},
    tables={name:{'rows':len(rows),'sha256':digest(out/(name+'.csv'))} for name,rows in slices.items()},
    assets={str(f):digest(f) for f in [Path('public/local-ai')/n for n in ['encoder.onnx','text.f32','embeddings.json','official.json','official.f32','birds.json']]+[Path('tools/ai/outputs/v08/private/v08.json'),Path('data/occurrence/cambodia.json'),p/'images.json',p/'scores.json']})
(out/'summary.json').write_text(json.dumps(summary,indent=2,ensure_ascii=False),encoding='utf8')
print(summary['nativeTested'],summary['comparison'])
