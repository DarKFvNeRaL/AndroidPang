"""Build small palette atlases from the approved Earth/Mars ball concepts."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]
# Circle positions in the approved source images (x, y, radius).
items=[('earth/bubblegum-ball-concept.png','earth-gum-balls.webp',(620,612,380),.92),
       ('mars/smoking-ball-concept.png','mars-smoke-balls.webp',(799,859,471),.035)]
hues=[0,.765,.335,.145,.58,.93,.075,.495]
for source,target,(x,y,r),base_hue in items:
    img=Image.open(root/'art'/source).convert('RGB').crop((x-r,y-r,x+r,y+r)).resize((256,256),Image.Resampling.LANCZOS)
    mask=Image.new('L',(1024,1024));ImageDraw.Draw(mask).ellipse((0,0,1023,1023),fill=255);mask=mask.resize((256,256),Image.Resampling.LANCZOS)
    original=np.array(img.convert('HSV'));atlas=Image.new('RGBA',(2048,256))
    for i,h in enumerate(hues):
        a=original.copy();a[:,:,0]=((a[:,:,0].astype(np.int16)+round((h-base_hue)*255))%256).astype('uint8')
        tile=Image.fromarray(a,'HSV').convert('RGBA');tile.putalpha(mask);atlas.alpha_composite(tile,(i*256,0))
    atlas.save(root/'web'/'assets'/target,'WEBP',lossless=True,method=6)
