"""Bake ten harbor light keys. Requires numpy and Pillow; no runtime pixel filters."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from harbor_village import harbor_village

root=Path(__file__).resolve().parents[1]/'web/assets'
base=np.asarray(Image.open(root/'coast.webp').convert('RGB'),dtype=np.float32)/255
h,w=base.shape[:2]; y,x=np.mgrid[:h,:w];x=x/w;y=y/h

def mix(a,b,t):
    return a+(b-a)*np.asarray(t)[...,None]

def feather(t):
    t=np.clip(t,0,1);return t*t*(3-2*t)

# Remove the baked disk and its path across the water before relighting.
# Replace only the disk, interpolating from sky on its immediate sides.
left,right=int(w*.71),int(w*.792)
patch=mix(base[:,left:left+1],base[:,right:right+1],np.clip((x-.71)/.082,0,1))
plate=mix(base,patch,feather((.076-np.hypot((x-.749)*w/h,y-.385))/.018))
plate=mix(plate,np.roll(base,int(.21*w),axis=1),feather((.155-abs(x-.75))/.08)*feather((y-.531)/.02)*feather((.85-y)/.045))
luma=plate@[.22,.68,.10]; night= np.stack([.008+.14*luma**2,.023+.24*luma**2,.068+.35*luma**1.6],axis=2)
# Cool the original warm horizon without erasing the harbor brushwork.
clear=mix(plate,np.array([.65,.85,.98])*(.60+.46*luma[...,None]),.72*feather((x-.34)/.18)*feather((.535-y)/.04))
rng=np.random.default_rng(2026);stars=[(rng.uniform(.12,.96),rng.uniform(.012,.28),rng.uniform(.65,1.35)) for _ in range(84)]
# sun or moon, normalized x/y, warm sky blend, night blend
keys=[('sun',.32,.22,.02,0),('sun',.39,.15,.02,0),('sun',.47,.10,0,0),('sun',.55,.09,.08,0),('sun',.61,.18,.32,0),('sun',.67,.30,.67,0),('sun',.75,.415,1,0),('moon',.80,.32,.95,.67),('moon',.72,.20,.7,.87),('moon',.64,.115,.4,1)]
# Distinct atmospheric grades: horizon and upper sky shift independently.
# Preserve painted cloud and terrain values rather than tinting the UI.
grades=[((1.03,.99,.82),(1.15,1.04,.88)),((.86,1.04,1.08),(1.06,1.06,.99)),
 ((.74,.99,1.13),(.95,1.08,1.10)),((.72,.90,1.15),(1.05,1.05,1.08)),
 ((.86,.86,1.05),(1.20,.98,.77)),((1.05,.77,.88),(1.29,.85,.58)),
 ((.95,.63,.91),(1.25,.65,.58)),((.70,.63,1.12),(1.17,.70,.97)),
 ((.64,.80,1.20),(.86,.78,1.09)),((.73,.88,1.08),(.80,.91,1.04))]
for i,(body,cx,cy,warm,dark) in enumerate(keys,1):
    moon=body=='moon';color=np.array([.76,.86,1.] if moon else [1.,.96-.12*warm,.81-.32*warm]);r=(.035 if moon else .038)
    frame=mix(mix(clear,plate,warm)* (1.09-.13*warm),night,dark)
    zenith,horizon=grades[i-1]
    grade=mix(np.array(zenith),np.array(horizon),feather(y/.54))
    frame*=mix(np.ones(3),grade,1-.52*feather((y-.53)/.20))
    if moon:
        for sx,sy,size in stars:
            px,py=int(sx*w),int(sy*h);frame[py,px]=mix(frame[py,px],np.ones(3),size*.53*dark)
    d=np.hypot((x-cx)*w/h,y-cy)
    frame=mix(frame,color,np.exp(-(d/(r*2.4))**2)*(.27 if moon else .58))
    disc=color if not moon else color*(.94+.034*np.sin(x*310+y*88)*np.cos(y*270))[...,None]
    frame=mix(frame,disc,feather((r-d)*h))
    # Wave crests catch light directly below the celestial body.
    water=feather((y-.542)/.016)*feather((.847-y)/.035)*np.exp(-((x-cx)/(.018+.115*np.clip(y-.54,0,1)))**2)
    glints=(.5+.5*np.sin(y*798+2*np.sin(x*75+y*72)))**6
    frame=mix(frame,color,water*(.06+.27*glints)*np.clip(.4+luma,0,1))
    harbor_village(frame,base,cx,cy,color,dark,moon or warm>=.67)
    plate_hd=Image.fromarray(np.uint8(np.clip(frame,0,1)*255)).resize((1920,1080),Image.Resampling.LANCZOS)
    plate_hd.filter(ImageFilter.UnsharpMask(radius=1.2,percent=115,threshold=3)).save(root/f'harbor-{i:02}.webp',quality=93,method=5)
