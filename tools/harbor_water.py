"""Bake a seamless 3-second wave loop (Pillow + NumPy, optional art tool).
Only the water rectangle ships as animation. The HD coastline remains static.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

assets=Path(__file__).resolve().parents[1]/'web/assets'
W,H=960,540
y0,y1=292,455
rgb=np.asarray(Image.open(assets/'coast.webp').convert('RGB').resize((W,H),Image.Resampling.LANCZOS))
mask=Image.new('L',(W,y1-y0));points=[(0,.718),(.13,.669),(.24,.635),(.32,.607),(.37,.604),(.37,.545),(.82,.545),(.85,.569),(.94,.575),(1,.592),(1,.84),(0,.84)]
ImageDraw.Draw(mask).polygon([(round(x*W),round(y*H)-y0) for x,y in points],fill=255)
mask=mask.filter(ImageFilter.GaussianBlur(1));y,x=np.mgrid[y0:y1,:W];f=np.sin(np.pi*(y-y0)/(y1-y0));frames=[]
for i in range(48):
    t=2*np.pi*i/48
    u=np.clip(x+f*(2*np.sin(t-y*.065+x*.007)+.7*np.sin(2*t+y*.09)),0,W-1.01)
    v=y+f*(1.4*np.sin(t-y*.097+x*.002)+.75*np.sin(2*t+y*.06))
    a=u.astype(int);b=v.astype(int);fx=(u-a)[:,:,None];fy=(v-b)[:,:,None]
    out=(rgb[b,a]*(1-fx)+rgb[b,a+1]*fx)*(1-fy)+(rgb[b+1,a]*(1-fx)+rgb[b+1,a+1]*fx)*fy
    frame=Image.fromarray(out.astype('uint8'));frame.putalpha(mask);frames.append(frame)
frames[0].save(assets/'tide.webp',save_all=True,append_images=frames[1:],duration=[62,63]*24,loop=0,quality=85,method=4)
