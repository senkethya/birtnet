"""R14 image preparation. Run at repo root."""
import sys, json, io
from collections import Counter
from pathlib import Path
sys.path.insert(0,'tools/ai')
from verify_offline import block_network
sys.addaudithook(block_network)
import r09, r12, a01, torch, numpy as np
from r09 import v
from open_clip.transform import PreprocessCfg, image_transform_v2
from bioclip.predict import preprocess_img
from PIL import TiffImagePlugin
out=Path('tools/ai/outputs/r14/private')
r09.OUT=out
torch.set_num_threads(4)
prior=v.ROOT/'r09/private'
for path,digest in v.read(prior/'summary.json')['revisions'].items():
    if path.endswith(('queries.json','encoder.onnx','birds.json','cambodia.json','v08.json')):
        v.require(v.sha256(Path(path))==digest, path)
old={r['sha256']:r for r in v.read(prior/'queries.json') if r['origin']=='current'}
_,current=r09.inventory()
unique={}
for row in current:
    h=row['sha256']
    if h in old and row['target']!=old[h]['target']:
        raise ValueError(row['photo'])
    if row['target'] and not row['conflict']:
        unique.setdefault(h,row)
print('previous/new/removed',len(set(unique)&old.keys()),len(unique.keys()-old.keys()),len(old.keys()-unique.keys()))
cfg=v.read(v.identify.MODEL_DIR/'open_clip_config.json')['preprocess_cfg']
b=image_transform_v2(PreprocessCfg(size=224,**cfg),is_train=False)
inventory=r09.INVENTORY
meta=v.read(inventory/'info.json')
assert meta['signature']['encoder']==r09.MODEL==v.sha256(v.MODEL) and v.sha256(inventory/'images.npz')==meta['cache']
with np.load(inventory/'images.npz') as data:
    cache={h:v.encode(data[h]) for h in data.files}
ref={br['sha256']:v.encode(np.asarray(item['int8']['features'],dtype=np.float32)) for item,br in zip(v.read(r12.OUT/'private/reference.json'),v.read(r12.OUT/'private/browser.json'),strict=True)}
def photo(path):
    if path.suffix.lower()!='.cr2':
        return a01.photo(path)
    with path.open('rb') as f:
        header=f.read(8)
        directory=TiffImagePlugin.ImageFileDirectory_v2(header)
        f.seek(int.from_bytes(header[4:],'little' if header[:2]==b'II' else 'big'))
        directory.load(f)
        assert directory.get(274)==1
        (offset,), (size,)=directory[273], directory[279]
        f.seek(offset)
        return v.identify.load_image(io.BytesIO(f.read(size)))
ort=v.quantize_image.ort
options=ort.SessionOptions()
options.intra_op_num_threads=8
session=ort.InferenceSession(str(v.MODEL),options,providers=['CPUExecutionProvider'])
def encode(pixels):
    values,=session.run(['embedding'],{'pixels':pixels[None].contiguous().numpy()})
    return v.encode(values[0])
stats=Counter()
for i,(h,r) in enumerate(unique.items()):
    file=out/(h+'.features')
    if not file.exists():
        path=r09.SOURCE/r['photo']
        with photo(path) as im:
            if h in cache:
                bvec,source=cache[h],'inventory2'
            elif h in old and path.suffix.lower() not in {'.cr2','.nef'} and np.array_equal(v.full_frame(path,cfg),b(im).numpy()):
                bvec,source=old[h]['image'],'R09-identical'
            else:
                bvec,source=encode(b(im)),'new'
            ovec=ref[h] if h in ref else encode(preprocess_img(im))
            file.write_text(json.dumps([bvec,source,ovec]),encoding='ascii')
    r['B'],r['cache'],r['O']=json.loads(file.read_text())
    v.vector(r['B']);v.vector(r['O'])
    stats[r['cache']]+=1
    stats['R12' if h in ref else 'official-new']+=1
    if i%30==0: print(i,stats,flush=True)
print(stats)
(out/'images.json').write_text(json.dumps(list(unique.values())),encoding='utf8')
