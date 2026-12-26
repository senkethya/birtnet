"""Summarize frozen R15.4 scores and compare one change at a time."""
import csv
from collections import Counter, defaultdict

from r15_4 import OUT, BASE, P1, ROOT, BESRA, table, save, r12, require, sha
from report_r15_3 import metrics, describe, change, K


def read_csv(path):
    with path.open(encoding='utf-8-sig',newline='') as stream:
        return list(csv.DictReader(stream))


def provenance(profiles):
    original = r12.read(P1/'embedding-provenance.json')[:674]
    manifest = r12.read(OUT/'freeze.json')
    records, sources = [], {}
    for method,p in profiles.items():
        records_for_method = original + p['rows']
        sources[method] = {r['id']:r['source'] for r in records_for_method}
        for i,r in enumerate(records_for_method):
            base = i < 674
            records.append(dict(method=method, id=r['id'], source=r['source'], publishedIndex=r['index'],
                                file='../r15.2/official.f32' if base else method+'.f32',
                                offset=i if base else i-674, sha256=r['sha256'],
                                lineage=r['input'][0] if base else r['lineage']))
    table('embedding-provenance.csv',records)
    manifest.update(base='../r15.2/official.f32',baseSha256=sha((BASE/'official.f32').read_bytes()),
                    format='little-endian float32, 768 components, base then profile suffix',
                    profiles={m:{k:v for k,v in p.items() if k!='rows'} for m,p in profiles.items()},
                    generation='P1 and P3 experimental only. See p3/manifest.json and ../r15.3/manifest.json.',
                    p3Parity=r12.read(OUT/'p3/manifest.json')['publishedParity'],
                    mappingFreeze=sha((OUT/'freeze.json').read_bytes()))
    return manifest,sources


def pair(left,right,kind):
    x,y = left['rank'], right['rank']
    return dict(comparison=kind, before=left['method'], after=right['method'],
                beforeCorrected=left['corrected'], afterCorrected=right['corrected'],
                **{k:right[k] for k in ['sha256','uuid','photo','english','group','splitReview']},
                beforeRank=x, afterRank=y, beforeWinner=left['predicted'],afterWinner=right['predicted'],
                beforeCosine=left['cosine'],afterCosine=right['cosine'],
                beforeMargin=left['targetMargin'],afterMargin=right['targetMargin'],
                **{f'top{k}':change(x,y,k) for k in K})


def report():
    profiles = r12.read(OUT/'profiles.json')
    manifest,sources = provenance(profiles)
    labels = {r['sha256']:r for r in read_csv(ROOT/'r15.2-evaluation/cases.csv')
              if r['scope']=='native' and r['classifier']=='staged'}
    birds = {r['uuid']:r for r in read_csv(ROOT/'r14/coverage.csv')}
    fly = {uid for uid,b in birds.items() if b['scientific'] in ('Terpsiphone affinis','Terpsiphone incei')}
    original = set(sources['P0'])
    eligible = set(r12.read(BASE/'occurrence/cambodia.json')['verifiedRecorded'])
    cases, groups = [],defaultdict(dict)
    for row in r12.read(OUT/'replay.json'):
        m,s,c,h = (row[k] for k in ['method','scope','corrected','sha256'])
        origin = sources['P0' if s=='matched' else m]
        case = describe(row,labels[h],birds,origin)
        case['flycatcherTarget'] = case['uuid'] in fly
        if case['uuid'] not in fly:
            case['pairRank'] = None
        cases.append(case)
        groups[m,s,c][h] = case
    require(len(groups)==24 and all(g.keys()==labels.keys() for g in groups.values()),'Partitions')
    totals, species, pairs, flycatchers = [],[],[],[]
    for (m,s,c),group in groups.items():
        source = sources['P0' if s=='matched' else m]
        members = (eligible & source.keys()) - ({BESRA} if c else set())
        meta = dict(method=m,scope=s,corrected=c,candidates=len(members),
                    published=sum(source[i]!='generated_canonical' for i in members),
                    generated=sum(source[i]=='generated_canonical' for i in members))
        data = [r for r in group.values() if r['uuid']]
        require(all(bool(r['rank'])==(r['uuid'] in members) and r['candidates']==len(members) for r in data),
                'Candidate selection')
        main = [r for r in data if r['group']=='unflagged']
        views = dict(unflagged=main,allLabelled=data,flagged=[r for r in data if r['group']=='flagged'],
                     splitExcluded=[r for r in main if not r['splitReview']],
                     previouslyAvailable=[r for r in main if r['uuid'] in original and r['uuid'] in eligible],
                     newlyAvailable=[r for r in main if r['uuid'] not in original and r['uuid'] in eligible])
        for view,rows in views.items():
            stats = metrics(rows)
            stats['publishedWins'] = len(rows)-stats['generatedWins']
            totals.append(dict(**meta,view=view,**stats,winnerSources=dict(Counter(r['winnerSource'] for r in rows))))
            if view not in ('unflagged','flagged','allLabelled'):
                continue
            grouped = defaultdict(list)
            for row in rows:
                grouped[row['uuid']].append(row)
            for uid,b in birds.items():
                sample = grouped[uid]
                if view!='unflagged' and not sample:
                    continue
                scores = metrics(sample)
                scores['publishedWins'] = len(sample)-scores['generatedWins']
                state = ('unavailable' if uid not in members else 'untested' if not sample else
                         'failed' if scores['correct']==0 else 'weak' if scores['top1']<.5 else 'tested')
                species.append(dict(**meta,view=view,uuid=uid,english=b['english'],scientific=b['scientific'],
                                    source=source.get(uid),state=state,**scores,
                                    errors=dict(Counter(x['predicted'] for x in sample if x['status']=='incorrect'))))
        for target in [*sorted(fly),None]:
            rows = [x for x in main if x['flycatcherTarget'] and (not target or x['uuid']==target)]
            flycatchers.append(dict(**meta,target=birds[target]['english'] if target else 'Both',photos=len(rows),
                                    **{f'{name}{k}':sum(bool(x[key] and x[key]<=k) for x in rows)
                                       for name,key in [('strict','rank'),('either','pairRank')] for k in K}))
        if s=='native':
            for row in data:
                h = row['sha256']
                if c:
                    pairs.append(pair(groups[m,s,False][h],row,'Besra'))
                for start in {'P1':['P0'],'verified':['P1'],'P2':['P1','verified'],
                              'P2-owl':['P2'],'P3':['P1']}.get(m,[]):
                    pairs.append(pair(groups[start,s,c][h],row,'representation'))
    for name, rows in [('summary',totals),('cases',cases),('bySpecies',species),
                       ('improvements-regressions',pairs),('flycatchers',flycatchers),
                       ('weak-species',[r for r in species if r['state'] in ('weak','failed')])]:
        table(name+'.csv',rows)
    save('summary.json',dict(results=totals,flycatchers=flycatchers,freeze=manifest['mappingFreeze']))
    files = [p for p in OUT.rglob('*') if p.is_file() and p!=OUT/'manifest.json']
    manifest['sha256'] = {p.relative_to(OUT).as_posix():sha(p.read_bytes()) for p in sorted(files)}
    save('manifest.json',manifest)
    for t in totals:
        if t['scope']=='native' and t['view']=='unflagged':
            print(t['method'],t['corrected'],t['published'],t['generated'],*[t[f'hits{k}'] for k in K],
                  round(t['mrr'],6),t['winnerSources'])


if __name__=='__main__':
    report()
