import json,csv,collections
from pathlib import Path
o=Path('tools/ai/outputs/r14')
def read(k):return list(csv.DictReader((o/(k+'.csv')).open(encoding='utf-8-sig')))
def brief(r):
 return ' '.join(str(r[k]) or '-' for k in ['english','labelled','correct','top3','top5','top10','meanRank','MRR','meanCosine','meanLossMargin','mostFrequentErrors'])
j=json.load(open(o/'summary.json'))
s=read('bySpecies')
n=[r for r in s if r['scope']=='native' and r['classifier']=='Official' and int(r['evaluated'])]
def rate(r):
 return [r['english'],r['photos']]+[r[k+'_correct'] if r[k+'_available']=='True' else '-' for k in ['Official','B','V08']]
import hashlib,math
for key,v in j['tables'].items():
 assert len(read(key))==v['rows']
 assert hashlib.sha256((o/(key+'.csv')).read_bytes()).hexdigest()==v['sha256']
a=read('coverage')
assert len(a)==len(set(r['uuid'] for r in a))==711
assert len(read('pittidae-coverage'))==8
assert len(s)==4266
c=read('cases')
assert len(c)==6*j['unique']
assert len(set((r['sha256'],r['scope'],r['classifier']) for r in c))==len(c)
for q in s:
 rows=[r for r in c if r['scope']==q['scope'] and r['classifier']==q['classifier'] and r['uuid']==q['uuid']]
 assert len(rows)==int(q['labelled'])
 ranks=[int(r['rank']) for r in rows if r['rank']]
 assert len(ranks)==int(q['evaluated'])
 for k in [1,3,5,10]:
  assert (abs(sum(x<=k for x in ranks)/len(ranks)-float(q['top'+str(k)]))<1e-7 if ranks else q['top'+str(k)]=='')
 assert int(q['correct'])==ranks.count(1)
 if ranks:assert abs(sum(1/x for x in ranks)/len(ranks)-float(q['MRR']))<1e-7
 for r in rows:
  if r['rank']:assert (float(r['targetMargin'])>=0)==(r['rank']=='1')
for level in ['Family','Genus']:
 for t in j['totals']:
  rows=[r for r in read('by'+level) if r['scope']==t['scope'] and r['classifier']==t['classifier']]
  for key in ['labelled','evaluated','correct','absent']:
   assert sum(int(r[key]) for r in rows)==t[key]
assert len(set(x['evaluated'] for x in j['totals'][3:]))==1
print('Verified all CSV checksums, cardinalities, cases, ranks, margins, grouped totals and matched denominators.')
