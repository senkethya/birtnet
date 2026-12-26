from common import *
import numpy as np
assert sha(old/'manifest.json')=='8290bde241b54e20369d3e5639035c3ed5a29188344d834df6887adc1c815983'
m=read(old/'manifest.json')
for path,digest in m['sha256'].items(): assert sha(old/path)==digest
c=out.parent/'r14/private/images.json'
a=out.parent/'r16.6'
p=read(a/'prompt-provenance.json')
assert sha(c)==m['evaluation']['images']==p['imageCache']
assert sha(a/'images.npz')==p['newCache']
assert sha(Path('public/local-ai/encoder.onnx'))==p['encoder']
assert read(old/'baseline.json')['model']==p['revision']
cache={r['sha256']:r['O'] for r in read(c)}
for r in read(old/'cache.json'):
 assert hashlib.sha256(base64.b64decode(cache[r['photoSha256']])).hexdigest()==r['officialVectorSha256']
files=defaultdict(list)
for path in sorted(root.rglob('*')):
 if path.is_file() and path.suffix.lower() in {'.avif','.jpg','.jpeg','.png','.webp','.cr2','.nef'}:files[sha(path)].append(path.relative_to(root).as_posix())
save('paths.json',files)
with np.load(a/'images.npz') as more:
 data=[]
 for h in sorted(set(files)|set(frozen)):
  label='R15.5' if h in cache else 'R16.6' if h in more else 'R17.5'
  data.append(dict(hash=h,origin=label,path=files.get(h,[None])[0],image=cache.get(h) or (base64.b64encode(more[h].tobytes()).decode() if h in more else None)))
save('input.json',data)
print(len(files),Counter(r['origin'] for r in data))
