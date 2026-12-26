from common import *
import itertools,statistics,math
paths=read(out/'paths.json');near=read(out/'near.json')
oldpaths=defaultdict(list)
for r in csvread(out.parent/'r14/private/dataset-inventory.csv'):
 if r['origin']=='current':oldpaths[r['sha256']].append(r['photo'])
assert set(oldpaths)==set(frozen)
extra={'asian brown flycater':'Asian Brown Flycatcher','brownp-streak flycatcher':'Brown-streaked Flycatcher','white-cheeked laughtingthrush':'White-cheeked Laughingthrush','taigar flycatcher':'Taiga Flycatcher'}
confirmed={}
aliases.update(confirmed)
conflict_id=None
def label(h):
 ids=set(); suggestions=set(); reasons=set()
 for p in paths[h]:
  f=Path(p).parent.name.lower().split(' (')[0]
  ids.update(names[key(aliases.get(f,f))])
  if f in extra and f not in confirmed:suggestions.add(extra[f])
  reasons.add('owner' if f in confirmed else 'alias' if f in aliases else 'folder')
 if len(ids)>1:return (conflict_id,'conflicting folders',' / '.join(sorted(birds[i]['englishName'] for i in ids)))
 if not ids:return (None,'review spelling',' / '.join(suggestions))
 return (next(iter(ids)),'+'.join(sorted(reasons)),'')
labels={h:label(h) for h in paths}
def name(i):return birds[i]['englishName'] if i else ''
raw=read(out/'scored.json')
scores={x['hash']:x for x in raw}
assert set(scores)==set(paths)|set(frozen)
prov=read(out/'prompt-provenance.json')
texts={p['id']:p for p in prov['species']}
base={x['id']:x for x in read(old/'baseline.json')['rows']}
gen={x['id']:x['familyId'] for x in read(old/'master/birds.json')['genera']}
fam={x['id']:x['scientificName'] for x in read(old/'master/birds.json')['families']}
def family(i):return fam[gen[birds[i]['genusId']]] if i else ''
def status(h):return 'added' if h not in frozen else 'removed' if h not in paths else 'previous'
def probable(h):
 return [x['hash'] for x in near.get(h,[]) if x['sameStem'] or (x['dHash']<=4 and x['meanAbsoluteDifference']<=3)]
inventory=[]
for h,x in scores.items():
 i,b,s=labels.get(h,(None,'removed',''))
 for path in sorted(set(paths.get(h,[])+oldpaths[h])):
  here=path in paths.get(h,[])
  inventory.append(dict(sha256=h,photo=path,current=here,priorPath=path in oldpaths[h],hashStatus=status(h),currentCopies=len(paths.get(h,[])),
   currentExpected=name(i),expectedUUID=i,basis=b,review=s,previous=frozen.get(h,{}).get('english'),previousFlag=frozen.get(h,{}).get('reviewFlag'),
   probableDuplicates='|'.join(probable(h)),similarityScreen=json.dumps(near.get(h,[])),imageSource=x['origin']))
table('photo-inventory.csv',inventory)
P=['P'+str(i) for i in range(1,10)]
M=['BioCLIP',*P,'Maximum','Average','Total','Prompt voting','Double voting 2/3','Double voting 3/3','BN final']
def unique(arr):
 top=max(arr);return arr.index(top) if arr.count(top)==1 else None
def case(h,i,scope,review):
 x=scores[h];d=x['decision'];ranked=x['ranked'];ids=[a for a,b in ranked];top=ids[:5]
 assert d['original']==top and len(ids)==625 and d['complete']
 assert all(base[j]['policy']=='verifiedRecorded' for j in ids)
 assert all(a[1]>=b[1] for a,b in zip(ranked,ranked[1:]))
 rank=ids.index(i)+1 if i in ids else None
 availability='unlabelled' if not i else 'unavailable' if not rank else 'outside' if rank>5 else 'inside'
 flag=frozen.get(h,{}).get('reviewFlag','')
 if frozen.get(h,{}).get('splitReview')=='True':review='taxonomic split review'
 c=dict(population=scope,sha256=h,photo=paths[h][0] if scope=='current' else frozen[h]['photo'],status=status(h),expected=name(i),uuid=i,family=family(i),review=review,priorFlag=flag,paths=json.dumps(paths[h] if scope=='current' else oldpaths[h],ensure_ascii=False),
  availability=availability,rank=rank,expectedRepresentation=base[i]['source'] if i else None,margin=ranked[0][1]-ranked[1][1],imageSource=x['origin'],reason=d['reason'],fallback=d['fallback'])
 for n,(j,v) in enumerate(ranked[:5],1):c.update({f'name{n}':name(j),f'uuid{n}':j,f'cosine{n}':v,f'source{n}':base[j]['source']})
 for k,m in enumerate(P):
  a=[z['prompts'][k]['cosine'] for z in d['candidates']]
  best=unique(a)
  assert (top[best] if best!=None else None)==d['positionsWon'][k]
  c[m+'Margin']=max(a)-sorted(a)[-2]
  c[m+'Rank']=1+sum(z>a[rank-1] for z in a) if availability=='inside' else None
 total=[z['total'] for z in d['candidates']]
 w=unique(total)
 wins=[ids[0],*d['positionsWon'],d['maximum'],d['average'],top[w] if w!=None else None,d['voting'],d['majority'],d['unanimous'],d['selected']]
 c.update({m:name(j) for m,j in zip(M,wins,strict=True)})
 return c
current=[case(h,i,'current',s or ('review distant bird' if frozen.get(h,{}).get('reviewFlag')=='uncertain distant bird' else '')) for h,(i,b,s) in labels.items()]
past=[case(h,r['uuid'] or None,'R15.5',r['reviewFlag']) for h,r in frozen.items()]
cases=current+past
table('cases.csv',cases)
def correct(c,m):return bool(c['uuid']) and c[m]==c['expected']
def pct(n,d):return n*100/d if d else None
def ok(c):return correct(c,'BioCLIP')
def labelled(rows):return [r for r in rows if r['uuid']]
L=labelled(current);prior=[c for c in past if frozen[c['sha256']]['group']=='unflagged']
assert len(prior)==300 and sum(map(ok,prior))==254
sets={'All labelled':L,'BioCLIP correct':[c for c in L if ok(c)],'BioCLIP incorrect':[c for c in L if not ok(c)],'Within Top-5':[c for c in L if c['availability']=='inside']}
groups={**sets,'Without review flags':[c for c in L if not c['review']],'Available':[c for c in L if c['rank']],'New labelled':[c for c in L if c['status']=='added'],'Previous labelled':[c for c in L if c['status']=='previous'],'R15.5 primary':prior,'R15.5 labelled':labelled(past),'R15.5 flagged':[c for c in past if frozen[c['sha256']]['group']=='flagged']}
def stats(rows,m):
 n=len(rows);corrects=sum(correct(c,m) for c in rows);orig=sum(map(ok,rows))
 keep=sum(ok(c) and correct(c,m) for c in rows);lost=orig-keep;gain=corrects-keep
 return dict(n=n,correct=corrects,accuracy=pct(corrects,n),preserved=keep,recovered=gain,lost=lost,net=gain-lost,abstentions=sum(not c[m] for c in rows),
  lostByAbstention=sum(ok(c) and not c[m] for c in rows),preservationPct=pct(keep,orig),recoveryPct=pct(gain,n-orig),unavailable=sum(c['availability']=='unavailable' for c in rows),outside=sum(c['availability']=='outside' for c in rows))
def by(rows,k):
 g=defaultdict(list)
 for r in rows:g[r[k]].append(r)
 return g
perfs=[];summary={}
for group,rows in groups.items():
 summary[group]={}
 for m in M:
  st=stats(rows,m)
  macro=[stats(sub,m)['accuracy'] for sub in by(rows,'expected').values()]
  st.update(species=len(macro),macroAccuracy=statistics.mean(macro) if macro else None)
  summary[group][m]=st;perfs.append(dict(group=group,method=m,**st))
table('individual-performance.csv',perfs)
for k,file in [('expected','bySpecies'),('family','byFamily')]:
 table(file+'.csv',[dict(population=g,group=j,uuid=r[0]['uuid'] if k=='expected' else None,family=r[0]['family'],method=m,**stats(r,m)) for g in ['All labelled','New labelled','R15.5 primary','R15.5 labelled'] for j,r in sorted(by(groups[g],k).items()) for m in M])
table('recovery-regression.csv',[dict(population=c['population'],sha256=c['sha256'],photo=c['photo'],expected=c['expected'],availability=c['availability'],method=m,original=c['BioCLIP'],prediction=c[m],change='recovered' if correct(c,m) else 'abstained' if not c[m] else 'lost') for c in labelled(cases) for m in M if ok(c)!=correct(c,m)])
pairRows=[];cond=[];comboRows=[]
for g,rows in sets.items():
 n=len(rows)
 for a,b in itertools.product(P,repeat=2):
  na=sum(correct(c,a) for c in rows);nb=sum(correct(c,b) for c in rows)
  both=sum(correct(c,a) and correct(c,b) for c in rows)
  agree=sum(bool(c[a]) and c[a]==c[b] for c in rows)
  x=dict(group=g,first=a,second=b,n=n)
  for k,v in dict(bothCorrect=both,bothIncorrect=n-na-nb+both,sameWrong=agree-both,onlyFirst=na-both,onlySecond=nb-both,agreement=agree,abstained=sum(not c[a] or not c[b] for c in rows)).items():
   x[k]=v;x[k+'Pct']=pct(v,n)
  pairRows.append(x)
  cond.append(dict(group=g,first=a,second=b,n=n,firstCorrect=na,bothCorrect=both,secondGivenFirstPct=pct(both,na),firstIncorrect=n-na,secondCorrectFirstIncorrect=nb-both,secondGivenFirstIncorrectPct=pct(nb-both,n-na)))
 for size in range(1,10):
  for keys in itertools.combinations(P,size):
   counts=Counter()
   for c in rows:
    choices=[c[k] for k in keys];v=choices.count(c['expected'])
    counts['allCorrect' if v==size else 'allIncorrect' if not v else 'mixed']+=1
    if len(set(choices))==1 and choices[0]:
     counts['allAgree']+=1
     if not v:counts['sameWrong']+=1
   x=dict(group=g,prompts='+'.join(keys),size=size,n=n)
   for k in ['allCorrect','allIncorrect','mixed','allAgree','sameWrong']:
    x[k]=counts[k];x[k+'Pct']=pct(counts[k],n)
   assert x['allAgree']==x['sameWrong']+x['allCorrect']
   comboRows.append(x)
table('prompt-agreement.csv',pairRows)
table('prompt-conditional-agreement.csv',cond)
table('prompt-combinations.csv',comboRows)
for g,rows in groups.items():
 print(g,len(rows),[summary[g][m]['correct'] for m in M])
details=[]
for h,x in scores.items():
 d=x['decision'];ids=d['original']
 for j,c in enumerate(d['candidates']):
  for k,p in enumerate(c['prompts']):
   assert p['text']==texts[c['id']]['texts'][k] and p['tokens']==texts[c['id']]['tokens'][k]
   details.append(dict(sha256=h,photo=x['path'] or frozen[h]['photo'],expectedCurrent=name(labels.get(h,[None])[0]),expectedFrozen=frozen.get(h,{}).get('english'),
    originalRank=j+1,species=name(c['id']),uuid=c['id'],representation=base[c['id']]['source'],bioCosine=x['ranked'][j][1],position=P[k],**p,
    winner=d['positionsWon'][k]==c['id'],maximum=c['maximum'],average=c['average'],total=c['total'],promptVotes=c['votes'],methodVotes=c['methodVotes'],finalRank=d['final'].index(c['id'])+1))
table('prompt-scores.csv',details)
oldset={(h,p) for h,v in oldpaths.items() for p in v};newset={(h,p) for h,v in paths.items() for p in v}
counts=dict(files=len(newset),unique=len(paths),exactCopies=len(newset)-len(paths),duplicateSets=sum(len(v)>1 for v in paths.values()),probablePairs=sum(len(probable(h)) for h in paths)//2,similarPairs=sum(map(len,near.values()))//2,oldFiles=len(oldset),newPaths=len(newset-oldset),removedPaths=len(oldset-newset),samePaths=len(oldset&newset),
 added=len(paths.keys()-frozen.keys()),removed=len(frozen.keys()-paths.keys()),reused=len(paths.keys()&frozen.keys()),source=Counter(scores[h]['origin'] for h in paths),
 labels=Counter(c['availability'] for c in current),unresolved=Counter(c['review'] for c in current if not c['uuid']),newSpecies=sorted(set(c['expected'] for c in L)-set(c['expected'] for c in past)),labelChanges=Counter(frozen[h]['english']+' → '+name(i) for h,(i,b,s) in labels.items() if h in frozen and frozen[h]['uuid'] and i and i!=frozen[h]['uuid']))
print(counts)
save('summary.json',dict(inventory=counts,performance=summary,combinationsPerGroup=511,pairsPerGroup=81,scope='verifiedRecorded',candidates=625,promptSpecies=len(texts),revision=prov['revision'],baseline=sha(old/'manifest.json'),diagnostics=sha(Path(prov['source']))))
def card(c):
 d=scores[c['sha256']]['decision']
 return dict(**c,columns=[[a['maximum'],a['average'],a['total'],a['votes'],a['methodVotes'],*[p['cosine'] for p in a['prompts']]] for a in d['candidates']],aliases=paths.get(c['sha256'],[]) if c['population']=='current' else oldpaths[c['sha256']],probable=probable(c['sha256']),preview=c['sha256'] in paths,primary=c['population']=='R15.5' and frozen[c['sha256']]['group']=='unflagged')
data=dict(cases=[card(c) for c in cases],summary=summary,inventory=counts,pairs=pairRows,conditional=cond,combos=comboRows,provenance=texts,methods=M)
(out/'report.html').write_text((out/'template.html').read_text(encoding='utf8').replace('DATA_HERE',json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')),encoding='utf8')
