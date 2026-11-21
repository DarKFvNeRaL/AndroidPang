"""Bake a flexing bottlenose dolphin, lit from the sky above the harbor."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator, CubicSpline

W,H=336,180
Y,X=np.indices((H,W));x=X/6-28;y=Y/6-15
sheet=Image.new('RGBA',(W*4,H*2))
rng=np.random.default_rng(1540);grain=rng.normal(0,1,(H,W))
# A swept, tapered body. Countershade from slate back to pearly belly, with
# grazing skylight, a warm wet highlight and subtle mottling along the flank.
samples=[-22,-19,-14,-8,-2,4,9,12.7,15.2,16.2,19.5,21.8,22.4]
mid=PchipInterpolator(samples,[4.5,4,1,-2,-3.6,-4.5,-4.7,-4.1,-2.8,-1.6,-1.5,-1.7,-2])
rad=PchipInterpolator(samples,[.04,.93,2.1,4.1,5.4,5.65,4.8,3.7,2.35,1.15,.89,.61,.03]);xx=np.clip(x,samples[0],samples[-1])
for i in range(8):
    beat=np.sin(i*np.pi/4);tail=3.3*beat;flex=tail*(np.clip((-xx-5)/17,0,1)**1.55)
    ny=(mid(xx)+flex-y)/rad(xx);inside=(abs(ny)<=1)&(x>=samples[0])&(x<=samples[-1]);ny=np.clip(ny,-1,1);nz=np.sqrt(1-ny*ny)
    mix=np.clip((.25-ny)*1.35,0,1)**1.6
    albedo=np.array([64,101,119])+(np.array([185,208,207])-np.array([64,101,119]))*mix[...,None]
    diffuse=.68+.34*np.maximum(0,ny*.78+nz*.62);shine=np.maximum(0,ny*.76+nz*.65)**68*np.exp(-((x-1)/15)**2)
    pigment=2*np.sin(x*1.6+np.sin(y*2)) + grain*1.3
    rgb=albedo*diffuse[...,None]+(shine*58+pigment)[...,None];rgba=np.dstack((rgb,inside*255)).clip(0,255).astype('uint8')
    c=Image.new('RGBA',(W,H));g=ImageDraw.Draw(c)
    def patch(nodes,color):
        nodes=np.array(nodes+[nodes[0]]);v=CubicSpline(np.arange(len(nodes)),nodes,bc_type='periodic')(np.arange(0,len(nodes)-1,.07));g.polygon([tuple(p) for p in (v+[28,15])*6],fill=color)
    patch([(-7,-6),(-5.6,-9.7),(-6,-13),(-2.7,-11.7),(1.1,-7.5)],'#517383');patch([(-5.9,-12.6),(-3.2,-10.5),(-.7,-7.8),(.4,-7.4),(-2.5,-11)],'#86a7b1');patch([(-21,4+tail),(-26,3+tail),(-24,5+tail),(-19.6,7+tail),(-23,10+tail),(-19,9+tail),(-16.4,6+tail)],'#577b8b')
    c.alpha_composite(Image.fromarray(rgba));patch([(3.7,-1.2),(4,1),(.2,5.4),(-5.7,8+beat*.65),(-3.3,4.3),(-.2,-.1)],'#416476');patch([(3.4,-.5),(.7,2.6),(-4.7,7),(-1.2,2.4)],'#7695a0');g.arc((12*6+168,(-3+15)*6,22*6+168,(.1+15)*6),25,149,fill='#607782',width=2)
    g.ellipse((238,65,246,73),fill='#1e3440');g.ellipse((240,66,242,68),fill='white');sheet.paste(c,(W*(i%4),H*(i//4)))
sheet.save(Path(__file__).resolve().parents[1]/'web/assets/dolphin-stroke.webp',lossless=True,method=5)
