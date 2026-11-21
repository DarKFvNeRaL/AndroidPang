"""Pre-light a short fan of harbor water. All trajectories share the dive point."""
from pathlib import Path
import math, random
from PIL import Image,ImageDraw,ImageFilter

W,H,S=304,144,4
sheet=Image.new('RGBA',(W*6,H*4));rng=random.Random(84)
# Cluster droplets around a handful of distinct sheets rather than radial confetti.
jets=[]
for side in [-1,1]:
    for j in range(7):
        dx=side*rng.uniform(7,52);up=rng.uniform(28,63)-.18*abs(dx)
        for k in range(30):
            jets.append((dx*rng.uniform(.65,1.18),up*rng.uniform(.6,1.15),rng.uniform(0,.06),rng.uniform(.15,1),rng.uniform(.38,1.1)))
for i in range(24):
    t=i/24*.96;mask=Image.new('L',(W,H));g=ImageDraw.Draw(mask)
    for vx,vy,delay,alpha,rad in jets:
        u=t-delay
        if u<0:continue
        x=W/2+vx*u*S;y=H-19+(-vy*u+70*u*u)*S
        if y>=H-17:continue
        r=S*rad*(1-.67*min(1,u));v=abs(vy-140*u);v=min(2.1,1+v/54)
        g.ellipse((x-r,y-r*v,x+r,y+r*v),fill=int(alpha*235*(1-u/.96)))
    mist=mask.filter(ImageFilter.GaussianBlur(3.9));frame=Image.new('RGBA',(W,H),(93,170,181));frame.putalpha(mist)
    water=Image.new('RGBA',(W,H),(167,219,220));water.putalpha(mask.filter(ImageFilter.GaussianBlur(.8)));frame.alpha_composite(water)
    glint=Image.new('RGBA',(W,H),(238,255,251));glint.putalpha(mask.point(lambda n:max(0,n-45)));frame.alpha_composite(glint,(0,-2))
    g=ImageDraw.Draw(frame)
    for j in range(3):
        r=(2+(.96*t+math.sqrt(t)*.24)*(25-j*6))*S;ry=r*.16;cx=W/2;cy=H-18+j*1.3
        g.arc((cx-r,cy-ry,cx+r,cy+ry),12,166,fill=(207,244,239,int(155*(1-t/.96)**1.4)),width=2)
        g.arc((cx-r,cy-ry,cx+r,cy+ry),194,348,fill=(119,191,197,int(135*(1-t/.96)**1.4)),width=2)
    sheet.paste(frame,(W*(i%6),H*(i//6)))
sheet.save(Path(__file__).resolve().parents[1]/'web/assets/dolphin-splash.webp',lossless=True,method=5)
