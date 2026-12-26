"""Aggregate the frozen R14 replay. No photos, encoders or production writes."""
from pathlib import Path
import csv
import hashlib
import json

from collections import Counter, defaultdict
root = Path('tools/ai/outputs')
old = root/'r14'
out = root/'r15.2-evaluation'


def read_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


assert hashlib.sha256((old/'cases.csv').read_bytes()).hexdigest() == (
    '92df218c56e315f5f9e74ea38cfd1a743570aa08d1b48296221b2de109f29248')
replay = read(out/'replay.json')
pop = replay['populations']
birds = {r['uuid']:r for r in read_csv(old/'coverage.csv')}
labels = {r['sha256']:r for r in read_csv(old/'cases.csv') if r['scope']=='native' and r['classifier']=='Official'}
added = set(pop['staged'])-set(pop['previous'])

K = (1, 3, 5, 10)
models = list(pop)
assert models == ['previous', 'staged', 'birdnet']
scopes = {'native': pop, 'matched': dict.fromkeys(models, replay['shared']),
          'expandedPair': dict.fromkeys(models[1:], replay['expanded'])}
assert len(added) == 59 and len(labels) == 322
assert len(replay['expanded']) == 599
assert set(replay['shared']) == set.intersection(*map(set, pop.values()))
assert set(replay['expanded']) == set(pop['staged']) & set(pop['birdnet'])


def export(name, rows):
    with (out / (name + '.csv')).open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)


def metrics(rows):
    ranks = [r['rank'] for r in rows if r['rank']]
    n = len(ranks)
    result = dict(labelled=len(rows), available=n, unavailable=len(rows)-n,
                  incorrect=n-ranks.count(1), correct=ranks.count(1))
    for k in K:
        hits = sum(rank <= k for rank in ranks)
        result[f'hits{k}'] = hits
        result[f'top{k}'] = hits/n if n else None
        result[f'allLabelledTop{k}'] = hits/len(rows) if rows else None
    return result


def category(m, member):
    if not member:
        return 'Unavailable'
    if not m['available']:
        return 'Untested'
    score = m['top1']
    return 'Strong' if score >= .8 else 'Moderate' if score >= .5 else 'Weak' if score else 'Failed'


def case(r):
    label = labels[r['sha256']]
    uid = r['uuid']
    assert uid == label['uuid']
    pool = scopes[r['scope']][r['classifier']]
    rank = r['rank']
    assert len(pool) == r['candidates'] and (uid in pool) == bool(rank)
    assert (rank if rank and rank <= 10 else None) == next(
        (i for i, (key, _) in enumerate(r['top10'], 1) if key == uid), None)
    winner, score = r['top10'][0]
    group = 'unresolved' if not uid else 'flagged' if label['reviewFlag'] else 'unflagged'
    outcome = ('unresolved' if not uid else 'unavailable' if not rank else
               'correct' if rank == 1 else 'incorrect')
    return dict(scope=r['scope'], classifier=r['classifier'], candidates=len(pool),
                **{k: label[k] for k in ('sha256', 'photo', 'allPaths', 'copies', 'uuid', 'english',
                                         'scientific', 'family', 'reviewFlag', 'historicalPartitions')},
                group=group, newlySupported=uid in added, outcome=outcome, rank=rank,
                correctCosine=r['cosine'], predicted=birds[winner]['english'], predictedId=winner,
                winnerCosine=score, top10Names=' | '.join(birds[key]['english'] for key, _ in r['top10']),
                top10Cosines=' | '.join(str(v) for _, v in r['top10']))


cases = [case(r) for r in replay['results']]
lookup = {(r['scope'], r['classifier'], r['sha256']): r for r in cases}
assert len(lookup) == len(cases) == 322 * 8
# Compare both native baselines to the frozen CSV, including unavailable targets.
for r in read_csv(old/'cases.csv'):
    if r['scope'] == 'native' and r['classifier'] in ('Official', 'B'):
        key = 'previous' if r['classifier'] == 'Official' else 'birdnet'
        q = lookup['native', key, r['sha256']]
        assert (q['rank'], q['predictedId'], q['winnerCosine']) == (
            int(r['rank']) if r['rank'] else None, r['predictedId'], float(r['winnerCosine']))

summary = dict(mappingManifestSha256=hashlib.sha256((root/'r15.2/manifest.json').read_bytes()).hexdigest(),
               r14ManifestSha256=hashlib.sha256((old/'summary.json').read_bytes()).hexdigest(),
               dataset='Frozen R14 exact hashes', groups=dict(Counter(r['group'] for r in cases
               if r['scope'] == 'native' and r['classifier'] == 'previous')),
               model=read(old/'summary.json')['revision'], tree=read(old/'summary.json')['tree'],
               definitions='Rates are fractions. topK uses available labels. allLabelledTopK uses every label in the group. Unresolved labels excluded.',
               additions=len(added), totals=[])
species = []
for scope, pools in scopes.items():
    for key, pool in pools.items():
        data = [r for r in cases if r['scope'] == scope and r['classifier'] == key and r['uuid']]
        for group in ['unflagged', 'flagged', 'all']:
            subset = [r for r in data if group == 'all' or r['group'] == group]
            meta = dict(scope=scope, classifier=key, group=group, candidates=len(pool))
            for cohort, selection in [('all', subset), ('Pittidae', [r for r in subset if r['family']=='Pittidae']),
                                      ('new', [r for r in subset if r['newlySupported']]),
                                      ('previouslyCovered', [r for r in subset if r['uuid'] in pop['previous']])]:
                summary['totals'].append(dict(**meta, cohort=cohort, **metrics(selection)))
            grouped = defaultdict(list)
            for r in subset:
                grouped[r['uuid']].append(r)
            for uid, bird in birds.items():
                rows = grouped[uid]
                if group == 'flagged' and not rows:
                    continue
                m = metrics(rows)
                errors = Counter(r['predicted'] for r in rows if r['outcome']=='incorrect')
                species.append(dict(**meta, uuid=uid, english=bird['english'], scientific=bird['scientific'],
                                    family=bird['family'], newlySupported=uid in added, member=uid in pool,
                                    category=category(m, uid in pool), smallSample=0 < len(rows) < 5,
                                    **m, errors=json.dumps(errors, ensure_ascii=False)))


def delta(x, y, k):
    if not x and not y:
        return 'bothUnavailable'
    if not x:
        return 'coverageHit' if y <= k else 'coverageMiss'
    if not y:
        return 'lostCoverage'
    if (x <= k) == (y <= k):
        return 'bothCorrect' if x <= k else 'bothIncorrect'
    return 'regression' if x <= k else 'correction'


paired = []
for scope, pools in scopes.items():
    for left, right in [('previous', 'staged'), ('birdnet', 'staged'), ('birdnet', 'previous')]:
        if left not in pools or right not in pools:
            continue
        for h, label in labels.items():
            if not label['uuid']:
                continue
            a, b = lookup[scope, left, h], lookup[scope, right, h]
            x, y = a['rank'], b['rank']
            if left == 'previous' and x:
                assert y >= x and a['correctCosine'] == b['correctCosine']
                if scope == 'matched':
                    assert x == y and a['top10Names'] == b['top10Names']
                if x == 1 and y > 1:
                    assert b['predictedId'] in added
            paired.append(dict(scope=scope, before=left, after=right, sha256=h, photo=a['photo'],
                               uuid=a['uuid'], english=a['english'], group=a['group'], reviewFlag=a['reviewFlag'],
                               beforeRank=x, afterRank=y, beforeWinner=a['predicted'], afterWinner=b['predicted'],
                               beforeScore=a['winnerCosine'], afterScore=b['winnerCosine'],
                               **{f'top{k}': delta(x,y,k) for k in K}))

changes = [r for r in paired if r['scope']=='native' and r['before']=='previous']
summary['changes'] = {group: {f'top{k}': dict(Counter(r[f'top{k}'] for r in changes if r['group']==group))
                              for k in K} for group in ['unflagged','flagged']}
export('summary', summary['totals'])
export('bySpecies', species)
export('newly-supported', [r for r in species if r['scope']=='native' and r['newlySupported']])
export('pittidae', [r for r in species if r['family']=='Pittidae'])
export('weak-species', [r for r in species if r['category'] in ('Weak', 'Failed')])
export('cases', cases)
export('review-flags', [r for r in cases if r['reviewFlag']])
export('unavailable', [r for r in cases if r['outcome']=='unavailable'])
export('mapping-changes', [r for r in changes if r['beforeRank'] != r['afterRank']])
export('paired', paired)
export('improvements-regressions', [r for r in paired if any(
    r[f'top{k}'] in ('correction', 'regression', 'coverageHit') for k in K)])
summary['sha256'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                     for p in sorted(out.glob('*.csv')) + [out/'replay.json']}
(out/'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf8')
print(summary['groups'], summary['changes']['unflagged'])
for r in summary['totals']:
    if r['group']=='unflagged' and (r['cohort']=='all' or r['scope']=='native'):
        print(r['scope'], r['classifier'], r['cohort'], r['labelled'], r['available'], *[r[f'hits{k}'] for k in K])
