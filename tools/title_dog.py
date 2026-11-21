"""Bake the photo-based title companion's breathing, head tilt and tail wag."""
import math
from pathlib import Path
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
assets=root/'web/assets'; S=640
rgb=np.array(Image.open(root/'art/harbor-dog/title-sculpt.png').convert('RGB'),float)
r,g,b=rgb.transpose(2,0,1); spill=g-np.maximum(r,b)
alpha=np.clip((36-spill)/34,0,1)
rgb[:,:,1]=np.minimum(g,np.maximum(r,b)+2)
# Dye the last tuft in source space so its charcoal guard hairs wag with it.
Y,X=np.indices(alpha.shape);u=X/alpha.shape[1];v=Y/alpha.shape[0]
edge=np.clip((.809-u)*84+np.sin(v*550)*.22,0,1)*np.clip((.715-v)*80,0,1)*np.clip((u-.70)*90,0,1)
rgb+=(rgb*.22+np.array([4,5,7])-rgb)*edge[:,:,None]
dog=Image.fromarray(np.dstack([rgb,255*alpha]).astype('uint8')).resize((S,S),Image.Resampling.LANCZOS)
# Warp the keyed portrait rather than translating the whole dog: paws stay
# planted, ears tilt with the head and wag amplitude grows toward the tail tip.
frames=[]
for i in range(64):
    t=math.tau*i/64
    def inverse(x,y):
        # Enlarge the body around the tail root and planted paws. Keep the
        # exposed brush unscaled, blending only at the root.
        tail_weight=np.clip((x/S-.678)/.05,0,1)*np.clip((y/S-.55)/.05,0,1)
        k=1+.10*(1-tail_weight);x=.69*S+(x-.69*S)/k;y=.94*S+(y-.94*S)/k
        u,v=x/S,y/S
        head=np.clip((.49-v)/.16,0,1)*np.clip((.72-u)/.16,0,1)
        tail=np.clip((u-.685)/.085,0,1)*np.clip((v-.46)/.10,0,1)
        a=.040*math.sin(t)*head
        w=.26*math.sin(3*t)*tail
        return (x+S*((v-.43)*a+(v-.82)*w),y-S*((u-.42)*a+(u-.69)*w+.005*math.sin(t)*np.clip((.92-v)/.5,0,1)))
    mesh=[]
    for y in range(0,S,20):
        for x in range(0,S,20):
            corners=((x,y),(x,y+20),(x+20,y+20),(x+20,y))
            mesh.append(((x,y,x+20,y+20),tuple(c for pt in corners for c in inverse(*pt))))
    frames.append(dog.transform(dog.size,Image.Transform.MESH,mesh,Image.Resampling.BICUBIC))
frames[0].save(assets/'title-dog-still.webp',quality=92)
frames[0].save(assets/'title-dog-wag.webp',save_all=True,append_images=frames[1:],loop=0,duration=40,quality=86,method=4)
palette=frames[0].convert('RGB').quantize(colors=255);gif=[]
for frame in frames:
    im=frame.convert('RGB').quantize(palette=palette,dither=Image.Dither.NONE)
    im.putpalette(palette.getpalette()+[0,0,0]);im.paste(255,mask=frame.getchannel('A').point(lambda a:255 if a<128 else 0));gif.append(im)
gif[0].save(root/'Pop-Panic-title-dog.gif',save_all=True,append_images=gif[1:],transparency=255,disposal=2,optimize=False,duration=40,loop=0)
