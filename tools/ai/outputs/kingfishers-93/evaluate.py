"""Direct family probes only. Run from repo root with tools/ai/.venv/Scripts/python -B."""
import csv, json, sys, hashlib
from pathlib import Path
sys.path.insert(0, str(Path('tools/ai').resolve()))
from verify_offline import attempts, block_network
sys.addaudithook(block_network)
import numpy as np
from PIL import Image, ImageOps
import a02, identify, quantize_image

out = Path(__file__).resolve().parent
source = Path('D:/birdnet-photos/Kingfishers')
expected = 'Alcedinidae'
def read(path):
    return json.loads(Path(path).read_text(encoding='utf8'))
def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()
def write(name, value):
    with (out/name).open('x',encoding='utf8') as f:
        json.dump(value,f,indent=2,allow_nan=False)
def table(name, rows, columns):
    with (out/name).open('x',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)

files=sorted(p for p in source.rglob('*') if p.is_file())
assert len(files)==15 and all(p.suffix.lower()=='.jpg' and p.parent==source and p.stem.replace('_','').rstrip('n').isdigit() for p in files)
hashes={p:sha(p) for p in files}
frozen=Path('tools/ai/outputs/v06-3/private/run-1/retrieval-1/cases.json')
prior={c['sha256'] for c in read(frozen)['cases']}
assert len(prior)==190
catalogue='dist/directory/birds.json'
birds=read(catalogue)
eligible=set(read('data/occurrence/cambodia.json')['verifiedRecorded'])
names=sorted({b['family'] for b in birds})
assert len(names)==93 and set(names)=={b['family'] for b in birds if b['id'] in eligible} and expected in names
model='public/local-ai/encoder.onnx'
model_hash=sha(model)
assert model_hash==read('tools/ai/outputs/beta-01e-int8/verification.json')['graph']['sha256']
cfg=read(identify.MODEL_DIR/'open_clip_config.json')['preprocess_cfg']
print('Encoding 93 literal scientific names',flush=True)
with a02.torch.inference_mode():
    text=a02.encoder()(names).numpy().astype(np.float64)
pixels=[]
shapes=[]
for path in files:
    with identify.load_image(path) as im:
        shapes.append(im.size)
        fitted=ImageOps.contain(im,(224,224),method=Image.Resampling.BICUBIC)
        w,h=fitted.size
        x,y=(224-w)//2,(224-h)//2
        frame=np.zeros((224,224,3),dtype=np.float32)
        frame[y:y+h,x:x+w]=(np.asarray(fitted,dtype=np.float32)/255-np.array(cfg['mean'],np.float32))/np.array(cfg['std'],np.float32)
        pixels.append(frame.transpose(2,0,1))
print('Scoring all original frames',flush=True)
features=quantize_image.benchmark(Path(model),np.stack(pixels).copy())
image=np.array(features['features'])[:,0,:]
for vectors in (image,text):
    assert np.isfinite(vectors).all() and vectors.shape[1]==768
    vectors/=np.linalg.norm(vectors,axis=1,keepdims=True)
scores=image@text.T
assert scores.shape==(15,93) and np.isfinite(scores).all() and not attempts
rows=[]
details=[]
for path, shape, arr in zip(files,shapes,scores,strict=True):
    ranked=sorted(zip(names,arr.tolist()), key=lambda r:-r[1])
    rank=next(i for i,(family,_) in enumerate(ranked,1) if family==expected)
    correct=ranked[rank-1][1]
    competitor,best=next(pair for pair in ranked if pair[0]!=expected)
    row=dict(filename=path.name,expectedSpecies='',expectedFamily=expected,predictedFamily=ranked[0][0],
             alcedinidaeCosine=correct,alcedinidaeRank=rank,competitor=competitor,competitorCosine=best,
             margin=correct-best,width=shape[0],height=shape[1],sha256=hashes[path],exactFrozenOverlap=hashes[path] in prior)
    rows.append(row)
    details.append(dict(**row,ranking=ranked))
assert hashes=={p:sha(p) for p in files}
failed=[r for r in rows if r['alcedinidaeRank']!=1]
ranks=np.array([r['alcedinidaeRank'] for r in rows])
summary=dict(source=str(source),photographs=len(files),uniqueHashes=len(set(hashes.values())),
             exactFrozenOverlaps=len(set(hashes.values())&prior),speciesLabels=0,families=len(names),
             hits={str(k):int((ranks<=k).sum()) for k in [1,3,5,10,20]},failures=len(failed),
             meanRank=float(ranks.mean()),medianRank=float(np.median(ranks)),MRR=float((1/ranks).mean()),
             meanMargin=float(np.mean([r['margin'] for r in rows])),model='BioCLIP 2',revision=identify.REVISION,
             encoderSha256=model_hash,catalogueSha256=sha(catalogue),prompts=names,
             method='Bare family names, FP32 text, INT8 ONNX images, EXIF RGB, full-frame bicubic fit 224, zero padding after normalization. Margin = expected minus strongest alternative.')
table('results.csv',rows,list(rows[0]))
table('failures.csv',failed,list(rows[0]))
write('results.json',dict(summary=summary,photographs=details))
write('summary.json',summary)
print({k:v for k,v in summary.items() if k!='prompts'})
for r in rows: print(r['filename'],r['alcedinidaeRank'],r['competitor'],round(r['margin'],6))
