"""Bake the fused boost from the blue shield art; no phone-side noise or blur."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import map_coordinates

assets=Path(__file__).resolve().parents[1]/'web/assets'
blue=np.asarray(Image.open(assets/'aura.webp').convert('RGBA'),float)
w,h=144,192
sheet=Image.new('RGBA',(4*w,8*h))  # 16 rear flame cells, then 16 near discharges
Y,X=np.indices((h,w));u=(X-w/2)/54;v=(Y-10)/173
for n in range(16):
    phase=n*np.pi/8
    # Keep the base planted while the tips billow sideways and rise in waves.
    lift=(1-v.clip(0,1))**1.6
    a=(u+.16*lift*np.sin(phase+v*9+u*3)+.043*np.sin(phase*2+v*12))*.5+.5
    b=v+.047*lift*np.cos(phase+u*8)+.028*np.sin(v*11-phase+u*4)*lift
    sample=np.array([map_coordinates(blue[:,:,k],[b*383,a*255],order=1) for k in range(4)])
    value=sample[2];white=sample[0];glow=np.clip(.88+.12*np.cos(v*14+phase*2),0,1)
    rgba=np.stack([value,np.minimum(255,value*(.73+.17*glow)+.10*white),.08*value+.49*white,sample[3]*glow],axis=-1)
    rear=Image.fromarray(rgba.astype('uint8'));d=ImageDraw.Draw(rear)
    for j in range(8):
        f=(n/16+j*.383)%1;x=w/2+(-1)**j*(29+18*f+4*np.sin(phase+j));y=175-155*f
        r=1+np.sin(np.pi*f);d.ellipse((x-r,y-r,x+r,y+r),fill=(255,233,86,int(188*np.sin(np.pi*f))))
    front=Image.new('RGBA',(w,h));d=ImageDraw.Draw(front)
    for side in [-1,1]:
        # Hold each channel for a pair of frames, then restrike elsewhere.
        k=n+(3 if side==1 else 0);rng=np.random.default_rng(191+k//2%8+side*12)
        ty=rng.uniform(14,75);height=rng.uniform(48,93);base=w/2+side*rng.uniform(36,46)
        if k%8==6:continue
        pts=[(base+side*(7*np.sin(np.pi*t)-11*t+rng.uniform(-7,7)),ty+height*t) for t in [0,.19,.34,.31,.56,.68,.65,.86,1]]
        x,y=pts[4];fork=[(x,y),(x+side*8,y-7),(x+side*11,y-4),(x+side*17,y-13)]
        for path,width in [(pts,5),(fork,3)]:
            for i,(a,b) in enumerate(zip(path,path[1:])):
                weight=.4+.6*np.sin(np.pi*(i+.4)/(len(path)-1));d.line([a,b],fill=(12,115,255,245),width=max(2,round(width*weight+2)))
                d.line([a,b],fill=(105,218,255,255),width=max(1,round(width*weight)));d.line([a,b],fill=(234,254,255,255),width=max(1,round(width*weight*.35)))
    halo=front.filter(ImageFilter.GaussianBlur(2.4));halo.alpha_composite(front)
    sheet.paste(rear,(n%4*w,n//4*h));sheet.paste(halo,(n%4*w,(4+n//4)*h))
sheet.save(assets/'gold-aura.webp',quality=93,method=5)
