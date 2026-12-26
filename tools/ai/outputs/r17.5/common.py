from pathlib import Path
import hashlib,json,csv,collections,base64,ast,re,sys,io
from collections import Counter,defaultdict
root=Path("D:/birdnet-photos")
out=Path("tools/ai/outputs/r17.5")
old=out.parent/'r15.5'
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def csvread(p):return list(csv.DictReader(p.open(encoding='utf-8-sig',newline='')))
def save(n,d):(out/n).write_text(json.dumps(d,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf8')
def table(n,rows):
 with (out/n).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
birds={b['id']:b for b in read(old/'master/birds.json')['species']}
frozen={r['sha256']:r for r in csvread(old/'cases.csv')}
key=lambda s:re.sub('[^a-z0-9]','',s.casefold())
names=defaultdict(set)
for i,b in birds.items():
 for k in ('englishName','scientificName'):names[key(b[k])].add(i)
for r in csvread(Path('tools/ai/evaluation_species.csv')): names[key(r['folder'])].update(names[key(r['name'])])
aliases=ast.literal_eval(Path('tools/ai/r09.py').read_text().split('ALIASES = ')[1].split('\n\n')[0])
