from common import *
import numpy as np,itertools
from PIL import Image
m=read(old/'manifest.json')
assert sha(old/'manifest.json')=='8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983'
for f,v in m['sha256'].items():assert sha(old/f)==v
assert sha(out.parent/'r14/private/images.json')==m['evaluation']['images']
assert sha(out.parent/'r16.6/images.npz')==read(out.parent/'r16.6/prompt-provenance.json')['newCache']
def vec(q):
 a=np.frombuffer(base64.b64decode(q),dtype='<f4').astype('float64')
 assert a.shape==(768,) and abs(np.linalg.norm(a)-1)<1e-4
 return a
text={s:vec(r['vector']) for s,r in read(next(out.glob('text-*.json')))}
pack=read(old/'baseline.json')
ix=[i for i,r in enumerate(pack['rows']) if r['policy']=='verifiedRecorded']
matrix=np.fromfile(old/'baseline.f32',dtype='<f4').reshape(711,768)[ix].astype('float64')
ids=[pack['rows'][i]['id'] for i in ix]
rows=read(out/'scored.json')
images=np.stack([vec(r['image']) for r in rows])
dots=images@matrix.T
def win(a):
 b=np.flatnonzero(a==a.max())
 return int(b[0]) if len(b)==1 else None
worst=0
for r,img,line in zip(rows,images,dots):
 order=np.argsort(-line,kind='stable')
 assert [ids[i] for i in order]==[x[0] for x in r['ranked']]
 worst=max(worst,float(abs(line[order]-np.array([x[1] for x in r['ranked']])).max()))
 d=r['decision'];cs=d['candidates'];top=d['original']
 assert not {'expected','target','uuid'} & r.keys()
 s=np.array([[img@text[p['text']] for p in x['prompts']] for x in cs])
 delta=abs(s-np.array([[p['cosine'] for p in x['prompts']] for x in cs]))
 worst=max(worst,float(delta.max()))
 assert [[p['rank'] for p in x['prompts']] for x in cs]==(1+(s[:,None,:]>s[None,:,:]).sum(axis=0)).tolist()
 wins=[win(col) for col in s.T]
 votes=np.array([wins.count(j) for j in range(5)])
 assert list(votes)==[x['votes'] for x in cs]
 for col,calc in [('maximum',s.max(1)),('average',s.mean(1)),('total',s.sum(1))]:
  assert max(abs(calc-[x[col] for x in cs]))<1e-12
 methods=[win(s.max(1)),win(s.mean(1)),win(votes)]
 cv=[methods.count(j) for j in range(5)]
 assert cv==[x['methodVotes'] for x in cs]
 assert [d['majority'],d['unanimous']]==[top[cv.index(max(cv))] if max(cv)>=n else None for n in (2,3)]
 assert d['final']==([top[j] for j in sorted(range(5),key=lambda j:-cv[j])] if max(cv)>=2 else top)
assert worst<1e-12
cases=csvread(out/'cases.csv')
L=[c for c in cases if c['population']=='current' and c['uuid']]
for file,number in [('prompt-conditional-agreement',324),('prompt-agreement',324),('prompt-combinations',2044),('prompt-scores',len(rows)*45)]:
 assert len(csvread(out/(file+'.csv')))==number
sets={'All labelled':L,'BioCLIP correct':[c for c in L if c['expected']==c['BioCLIP']],'BioCLIP incorrect':[c for c in L if c['expected']!=c['BioCLIP']],'Within Top-5':[c for c in L if c['rank'] in list('12345')]}
for a,b in zip(csvread(out/'prompt-agreement.csv'),csvread(out/'prompt-conditional-agreement.csv')):
 z=sets[a['group']];p,q=a['first'],a['second']
 A={x['sha256'] for x in z if x[p]==x['expected']};B={x['sha256'] for x in z if x[q]==x['expected']}
 assert [int(a[k]) for k in ('bothCorrect','onlyFirst','onlySecond','bothIncorrect','sameWrong','agreement')]==[len(A&B),len(A-B),len(B-A),len(z)-len(A|B),sum(c[p]==c[q]!=c['expected'] for c in z),sum(c[p]==c[q] for c in z)]
 if A:assert abs(float(b['secondGivenFirstPct'])-100*len(A&B)/len(A))<1e-10
for a in csvread(out/'prompt-combinations.csv'):
 z=sets[a['group']];keys=a['prompts'].split('+')
 u=[set(c[k] for k in keys) for c in z]
 assert sum(len(t)==1 for t in u)==int(a['allAgree'])
 assert sum(c['expected'] not in t for c,t in zip(z,u))==int(a['allIncorrect'])
 assert sum({c['expected']}==t for c,t in zip(z,u))==int(a['allCorrect'])
for h,files in read(out/'paths.json').items():
 with Image.open(out/'thumbs'/(h+'.webp')) as im:im.verify()
 for path in files:assert sha(root/path)==h,path
print('validated',len(rows),'maximum drift',worst)

assert set(p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file() and p.suffix.lower() in {'.avif','.jpg','.jpeg','.png','.webp','.cr2','.nef'})=={p for paths in read(out/'paths.json').values() for p in paths}
for h,group in itertools.groupby(sorted(cases,key=lambda c:c['sha256']),key=lambda c:c['sha256']):
 group=list(group)
 if len(group)==2:
  for k in ['BioCLIP','BN final','Average','Maximum','Total','Prompt voting','Double voting 2/3','Double voting 3/3']+['P'+str(i) for i in range(1,10)]:
   assert group[0][k]==group[1][k]
for m,z in read(out/'summary.json')['performance']['All labelled'].items():
 preserved=sum(r['expected']==r[m]==r['BioCLIP'] for r in L)
 recovered=sum(r['expected']==r[m]!=r['BioCLIP'] for r in L)
 assert preserved==z['preserved'] and recovered==z['recovered'] and z['net']==z['correct']-sum(c['expected']==c['BioCLIP'] for c in L)
print('Label independence and method totals verified.')
