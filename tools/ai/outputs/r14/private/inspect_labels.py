from pathlib import Path
import sys
sys.path.insert(0,'tools/ai')
import a01
from PIL import Image,ImageDraw,TiffImagePlugin
import io
p=Path('D:/birdnet-photos/verditor-flycatcher')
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
        return a01.identify.load_image(io.BytesIO(f.read(size)))

screen=Image.new('RGB',(1100,6*164),'#cccccc')
d=ImageDraw.Draw(screen)
for i,path in enumerate(sorted(f for f in p.iterdir() if f.suffix.lower() in ('.jpg','.cr2','.nef'))):
 with photo(path) as im:
    im.thumbnail((218,144))
    x=i%5*220;y=i//5*164
    screen.paste(im,(x,y))
    d.text((x,y+144),path.name,fill='black')
screen.save('tools/ai/outputs/r14/private/inspection.jpg',quality=95)
