"""R15.3 reporting. Labels are joined after the frozen score replay."""
import csv
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean

from r15_3 import ROOT, OUT, r12, require, save, sha, table

K = (1, 3, 5, 10)
SPLIT = {'_SSK8527-2.jpg', '_SSK8527.jpg'}


def metrics(rows):
    valid = [r for r in rows if r['rank']]
    ranks = [r['rank'] for r in valid]
    n = len(ranks)
    result = dict(labelled=len(rows), available=n, unavailable=len(rows)-n, correct=ranks.count(1),
                  incorrect=n-ranks.count(1), smallSample=0 < n < 5,
                  meanRank=mean(ranks) if n else None, mrr=mean(1/i for i in ranks) if n else None,
                  meanCosine=mean(r['cosine'] for r in valid) if n else None,
                  publishedWins=sum(r['winnerSource']=='published' for r in rows),
                  generatedWins=sum(r['winnerSource']=='generated_canonical' for r in rows))
    for name, winners in [('winMargin', True), ('lossMargin', False)]:
        values = [r['targetMargin'] for r in valid if (r['rank']==1)==winners]
        result[name] = mean(values) if values else None
    for k in K:
        hits = sum(rank <= k for rank in ranks)
        result[f'hits{k}'] = hits
        result[f'top{k}'] = hits/n if n else None
        result[f'allTop{k}'] = hits/len(rows) if rows else None
    return result


def describe(row, label, birds, sources):
    uid = row['uuid']
    require(uid == label['uuid'], 'Target drift')
    first, second = row['top10'][:2]
    rank = row['rank']
    rival = second if rank == 1 else first
    result = {k:v for k,v in row.items() if k!='top10'}
    result.update({k:label[k] for k in ['photo','english','scientific','family','group','reviewFlag']})
    result.update(splitReview=Path(label['photo']).name in SPLIT, targetSource=sources.get(uid),
                  status='unresolved' if not uid else 'unavailable' if not rank else
                         'correct' if rank==1 else 'incorrect',
                  predictedId=first[0], predicted=birds[first[0]]['english'], winnerSource=sources[first[0]],
                  winnerCosine=first[1], topTwoGap=first[1]-second[1],
                  targetMargin=row['cosine']-rival[1] if rank else None,
                  top10Names=[birds[i]['english'] for i,_ in row['top10']], top10Cosines=[s for _,s in row['top10']])
    return result


def change(x, y, k):
    if not y:
        return 'unavailable'
    if not x:
        return 'coverageHit' if y<=k else 'coverageMiss'
    if x<=k<y:
        return 'regression'
    if y<=k<x:
        return 'correction'
    return 'bothHit' if y<=k else 'bothMiss'


def report():
    frozen = ROOT/'r15.2-evaluation'
    r12.verify(frozen/'summary.json','1c8c1407fc91bc5ee50a807f91063597a821d753abbc55df9dab151bc7ce156e')
    r12.verify(frozen/'cases.csv', r12.read(frozen/'summary.json')['sha256']['cases.csv'])
    with (frozen/'cases.csv').open(encoding='utf-8-sig', newline='') as f:
        labels = {r['sha256']:r for r in csv.DictReader(f) if r['scope']=='native' and r['classifier']=='staged'}
    with (ROOT/'r14/coverage.csv').open(encoding='utf-8-sig', newline='') as f:
        birds = {r['uuid']:r for r in csv.DictReader(f)}
    sources = {r['id']:r['source'] for r in r12.read(OUT/'embedding-provenance.json')}
    replay = r12.read(OUT/'replay.json')
    manifest = r12.read(OUT/'manifest.json')
    p1 = manifest['variant']
    old = set(replay['original'])
    new = set(replay['members']) - old
    require(Counter(r['group'] for r in labels.values()) == dict(unflagged=300,flagged=21,unresolved=1),
            'Frozen review groups')
    cases = [describe(r, labels[r['sha256']], birds, sources) for r in replay['results']]
    index = {(r['method'],r['scope'],r['sha256']):r for r in cases}
    require(len(index)==len(cases)==1288, 'Replay size')
    totals, species, families, pairs, confusion = [], [], [], [], []
    for h, label in labels.items():
        if not label['uuid']:
            continue
        x, y = (index[m,'native',h] for m in ['P0',p1])
        pairs.append(dict(sha256=h, photo=x['photo'], uuid=x['uuid'], english=x['english'], group=x['group'],
                          splitReview=x['splitReview'], after=p1, oldRank=x['rank'], newRank=y['rank'],
                          oldWinner=x['predicted'], newWinner=y['predicted'], winnerSource=y['winnerSource'],
                          oldMargin=x['targetMargin'], newMargin=y['targetMargin'],
                          **{f'top{k}':change(x['rank'],y['rank'],k) for k in K}))
    for method in ['P0',p1]:
        for scope in ['native','matched']:
            pool = old if method=='P0' or scope=='matched' else old|new
            data = [index[method,scope,h] for h in labels if labels[h]['uuid']]
            require(all(bool(r['rank']) == (r['uuid'] in pool) for r in data), 'Target availability')
            clean = [r for r in data if r['group']=='unflagged']
            views = dict(unflagged=clean, allLabelled=data, flagged=[r for r in data if r['group']=='flagged'],
                         splitExcluded=[r for r in clean if not r['splitReview']],
                         newlyCovered=[r for r in clean if r['uuid'] in new],
                         newSplitExcluded=[r for r in clean if r['uuid'] in new and not r['splitReview']],
                         previouslyCovered=[r for r in clean if r['uuid'] in old])
            for view, rows in views.items():
                meta = dict(method=method, scope=scope, view=view, candidates=len(pool))
                totals.append(dict(**meta, **metrics(rows)))
                errors = Counter((r['uuid'],r['predictedId']) for r in rows if r['status']=='incorrect')
                for (target,pred), count in errors.items():
                    confusion.append(dict(**meta, targetId=target, target=birds[target]['english'],
                                          predictedId=pred, predicted=birds[pred]['english'],
                                          source=sources[pred], count=count))
                if view not in ['unflagged','allLabelled','flagged','splitExcluded']:
                    continue
                by_id, by_family = defaultdict(list), defaultdict(list)
                for r in rows:
                    by_id[r['uuid']].append(r)
                    by_family[r['family']].append(r)
                for uid, bird in birds.items():
                    if view!='unflagged' and uid not in by_id:
                        continue
                    species.append(dict(**meta, uuid=uid, english=bird['english'], scientific=bird['scientific'],
                                        family=bird['family'], source=sources[uid], eligible=uid in pool,
                                        **metrics(by_id[uid])))
                for family, group in sorted(by_family.items()):
                    families.append(dict(**meta, family=family, species=len({r['uuid'] for r in group}),
                                         **metrics(group)))
    for t in totals:
        if t['view']=='unflagged':
            print(t['method'], t['scope'], t['available'], [t[f'hits{k}'] for k in K], t['mrr'])
            if t['method']=='P0' or t['scope']=='matched':
                require([t['available'],t['correct'],t['incorrect'],t['unavailable'],t['hits3'],
                         t['hits5'],t['hits10']]==[279,251,28,21,275,278,279], 'Baseline mismatch')
            else:
                require(t['available']==295, 'Unexpected extension availability')
    require(sum(r['splitReview'] for r in pairs)==2, 'Sensitivity cases')
    for name, rows in [('summary',totals),('byFamily',families),('bySpecies',species),('cases',cases),
                       ('improvements-regressions',pairs),('confusions',confusion),
                       ('unavailable',[r for r in cases if r['status']=='unavailable']),
                       ('weak-species',[r for r in species if r['available'] and r['top1']<.5])]:
        table(name+'.csv',rows)
    files = sorted(OUT.glob('*.csv')) + [OUT/n for n in ['manifest.json','extension.f32','replay.json',
                                                        'embedding-provenance.json','control-status.json']]
    save('summary.json', dict(variant=p1, publishedParity=manifest['publishedParity'], totals=totals,
                              changes={str(k):dict(Counter(r[f'top{k}'] for r in pairs if r['group']=='unflagged'))
                                       for k in K}, sha256={p.name:sha(p.read_bytes()) for p in files}))


if __name__ == '__main__':
    report()
