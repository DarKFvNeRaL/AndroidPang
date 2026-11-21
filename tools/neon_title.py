"""Bake emissive bevels and extruded letter sides once, not in the WebView."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
import numpy as np
root=Path(__file__).resolve().parents[1]/'web/assets'
font=ImageFont.truetype(str(root/'barlow.ttf'),204)
def bake(words,colors,join_last=False,compact=False):
 boxes=[font.getbbox(w) for w in words];gap=0 if compact else 28;pad=56
 W=sum(b[2]-b[0] for b in boxes)+gap+pad*2+10;H=max(b[3]-b[1] for b in boxes)+pad*2+20
 canvas=Image.new('RGBA',(W,H));x=pad
 for word,box,tint in zip(words,boxes,colors):
  mask=Image.new('L',(W,H));ImageDraw.Draw(mask).text((x-box[0],pad-box[1]),word,font=font,fill=255)
  color=np.array(tint);rgb=lambda c:tuple(np.asarray(c).clip(0,255).astype('uint8'))
  def layer(col,alpha,dx=0,dy=0):
     im=Image.new('RGBA',mask.size,col);im.putalpha(alpha);canvas.alpha_composite(im,(dx,dy))
  layer((7,8,28),mask.filter(ImageFilter.GaussianBlur(5)),12,23)
  for blur,opacity in [(20,.90),(8,.80)]:layer(tint,mask.filter(ImageFilter.GaussianBlur(blur)).point(lambda a:round(a*opacity)))
  for z in range(21,0,-1):layer(rgb(color*(.17+.30*(z/21)**3+.22*np.exp(-((z-16)/1.7)**2))+[13,8,21]),mask,z//2,z)
  h=gaussian_filter(np.minimum(distance_transform_edt(np.asarray(mask)>127),7.),.85);dy,dx=np.gradient(h);ny,nx=-dy*.85,-dx*.85
  norm=np.sqrt(nx*nx+ny*ny+1);spec=((-.38*nx-.68*ny+.62)/norm).clip(0,1)**9
  y=np.indices((H,W))[0];t=(y-pad)/max(1,box[3]-box[1]);light=.20+.48*np.exp(-((t-.24)/.22)**2)+.32*np.exp(-((t-.72)/.22)**2)
  face=color+(245-color)*light[:,:,None]*(.42 if join_last else 1);face*=((.86-.38*dy/norm-.22*dx/norm)[:,:,None]);face+=spec[:,:,None]*180
  # A fine internal groove carries a pale neon filament around the glossy face.
  dist=distance_transform_edt(np.asarray(mask)>128);face+=np.exp(-((dist-4)/1.65)**2)[:,:,None]*112
  im=Image.fromarray(face.clip(0,255).astype('uint8'));im.putalpha(mask);canvas.alpha_composite(im);x+=box[2]-box[0]+(0 if join_last and word==words[1] else gap)
 name=''.join(words).rstrip('!') if compact else words[0]+'-'+''.join(words[1:])
 canvas.save(root/('neon-'+name.lower()+'.webp'),lossless=True)

arcade_colors=[(255,194,12),(247,52,28),(29,105,247)]
bake(['GAME','OV','ER'],arcade_colors,join_last=True)
bake(['GAME','PAU','SED'],arcade_colors,join_last=True)
bake(['STAGE','CLE','AR'],arcade_colors,join_last=True)
bake(['B','OO','OM!!'],arcade_colors,join_last=True,compact=True)
