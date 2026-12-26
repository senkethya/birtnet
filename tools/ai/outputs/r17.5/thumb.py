from common import *
from PIL import Image,ImageOps,TiffImagePlugin
import numpy as np
paths=read(out/'paths.json')
folder=out/'thumbs'
folder.mkdir(exist_ok=True)
def open_photo(p):
 if p.suffix.lower() not in ['.nef','.cr2']:return Image.open(p)
 with p.open('rb') as f:
  header=f.read(8)
  directory=TiffImagePlugin.ImageFileDirectory_v2(header)
  f.seek(int.from_bytes(header[4:],'little' if header[:2]==b'II' else 'big'))
  directory.load(f)
  assert directory.get(274)==1
  if p.suffix.lower()=='.cr2':
   (offset,),(size,)=directory[273],directory[279]
  else:
   previews=[]
   for pos in directory[330]:
    f.seek(pos);sub=TiffImagePlugin.ImageFileDirectory_v2(header);sub.load(f)
    if 513 in sub:previews.append((sub[514],sub[513]))
   size,offset=max(previews)
  f.seek(offset)
  return Image.open(io.BytesIO(f.read(size)))
near=defaultdict(list); signatures=[]
for h,pp in paths.items():
 p=root/pp[0]
 with open_photo(p) as im:
  im.draft('RGB',(640,640))
  im=ImageOps.exif_transpose(im).convert('RGB')
  im.thumbnail((520,520),Image.Resampling.LANCZOS)
  im.save(folder/(h+'.webp'),quality=84)
  small=np.asarray(im.resize((32,32)),dtype=np.int16)
  a=np.asarray(im.convert('L').resize((9,8)))
  dh=int.from_bytes(np.packbits(a[:,1:]>a[:,:-1]),'big')
  for h2,b,z in signatures:
   dist=(dh^b).bit_count()
   same=any(Path(path).stem.casefold()==p.stem.casefold() and Path(path).parent==p.relative_to(root).parent for path in paths[h2])
   if same or dist<=9:
    mad=float(np.abs(small-z).mean())
    if same or mad<=12:
     for x,y in [(h,h2),(h2,h)]:near[x].append(dict(hash=y,dHash=dist,meanAbsoluteDifference=mad,sameStem=same))
  signatures.append((h,dh,small))
save('near.json',near)
print(len(near),sum(map(len,near.values()))//2)
