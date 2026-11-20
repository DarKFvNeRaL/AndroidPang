"""Bake emissive bevels and extruded letter sides once, not in the WebView."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
import numpy as np
root=Path(__file__).resolve().parents[1]/'web/assets'
font=ImageFont.truetype(str(root/'barlow.ttf'),204)
words=['GAME','OVER']; boxes=[font.getbbox(w) for w in words];gap=28;pad=42
W=sum(b[2]-b[0] for b in boxes)+gap+pad*2+10;H=max(b[3]-b[1] for b in boxes)+pad*2+20
canvas=Image.new('RGBA',(W,H));x=pad
for word,box,tint in zip(words,boxes,[(255,45,143),(18,225,253)]):
 mask=Image.new('L',(W,H));ImageDraw.Draw(mask).text((x-box[0],pad-box[1]),word,font=font,fill=255)
 color=np.array(tint);rgb=lambda c:tuple(np.asarray(c).clip(0,255).astype('uint8'))
 def layer(col,alpha,dx=0,dy=0):
    im=Image.new('RGBA',mask.size,col);im.putalpha(alpha);canvas.alpha_composite(im,(dx,dy))
 for blur,opacity in [(16,.84),(6,.68)]:layer(tint,mask.filter(ImageFilter.GaussianBlur(blur)).point(lambda a:round(a*opacity)))
 for z in range(14,0,-1):layer(rgb(color*(.17+.25*(z/14)**3)+[13,8,21]),mask,z//2,z)
 h=gaussian_filter(np.minimum(distance_transform_edt(np.asarray(mask)>127),7.),.85);dy,dx=np.gradient(h);ny,nx=-dy*.85,-dx*.85
 norm=np.sqrt(nx*nx+ny*ny+1);spec=((-.38*nx-.68*ny+.62)/norm).clip(0,1)**9
 y=np.indices((H,W))[0];t=(y-pad)/max(1,box[3]-box[1]);light=.20+.48*np.exp(-((t-.24)/.22)**2)+.32*np.exp(-((t-.72)/.22)**2)
 face=color+(245-color)*light[:,:,None];face*=((.86-.38*dy/norm-.22*dx/norm)[:,:,None]);face+=spec[:,:,None]*180
 # A fine internal groove carries a pale neon filament around the glossy face.
 dist=distance_transform_edt(np.asarray(mask)>128);face+=np.exp(-((dist-4)/1.65)**2)[:,:,None]*112
 im=Image.fromarray(face.clip(0,255).astype('uint8'));im.putalpha(mask);canvas.alpha_composite(im);x+=box[2]-box[0]+gap
canvas.save(root/'neon-game-over.webp',lossless=True)
