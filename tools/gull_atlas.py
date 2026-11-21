"""Bake a flapping gull with shaded, overlapping flight feathers (NumPy/Pillow)."""
from pathlib import Path
import numpy as np
from PIL import Image
from math import sin, cos, pi

N=384; CELL=192
V=lambda *xyz:np.array(xyz,dtype=float)
def unit(v):return v/np.linalg.norm(v)
# Slightly head-on view: far and near wing silhouettes separate in glide.
view=unit(V(.48,.19,.85));right=unit(np.cross(V(0,1,0),view));up=np.cross(view,right)
y,x=np.indices((N,N));plane=(x[:,:,None]-N/2)*right*35/N+(N/2-y[:,:,None])*up*35/N
sun=unit(V(-.4,.82,.42));half=unit(sun+view)
def frame(phase):
    depth=np.full((N,N),-1e5);img=np.zeros((N,N,4),dtype=np.uint8)
    def oval(center,axes,col,gloss=.08):
        M=np.linalg.inv(np.array(axes).T);o=(plane-center)@M.T;d=M@view
        b=o@d;a=d@d;disc=b*b-a*((o*o).sum(2)-1);z=(-b+np.sqrt(np.maximum(0,disc)))/a;ok=(disc>=0)&(z>depth)
        if not ok.any():return
        depth[ok]=z[ok];n=(o[ok]+z[ok,None]*d)@M;n/=np.linalg.norm(n,axis=1)[:,None];lam=np.maximum(0,n@sun);spec=np.maximum(0,n@half)**24
        lit=np.array(col)*(.58+.41*lam[:,None])+np.array([12,18,27])*(1-lam[:,None])+255*gloss*spec[:,None];img[ok,:3]=lit.clip(0,255);img[ok,3]=255
    def egg(x,y,z,a,b,c,col,gloss=.08):oval(V(x,y,z),[V(a,0,0),V(0,b,0),V(0,0,c)],col,gloss)
    def feather(p,q,w,col,thick=.31):
        v=(q-p)/2;side=unit(np.cross(v,V(0,1,0)));n=unit(np.cross(side,v));oval((p+q)/2,[v,side*w,n*thick],col)
    for s in [-1,1]:
        for j in range(4):feather(V(-3,.1,s*.4),V(-10-j*.13,.9,s*(.55+j*.61)),.64,(213,222,229))
    egg(-.4,0,0,6,2.45,2.2,(222,229,232));egg(-1.4,.9,0,4.7,1.7,2.23,(165,183,200))
    egg(3.55,.95,0,3.1,2.18,1.83,(246,244,229));egg(5.5,2,0,2.25,2.1,1.85,(251,248,230));egg(8.05,1.55,0,2.15,.49,.62,(248,180,43));egg(9.55,1.28,0,.53,.4,.46,(214,114,41))
    for s in [-1,1]:
        egg(6.46,2.41,s*1.55,.44,.44,.28,(243,189,65));egg(6.53,2.45,s*1.71,.31,.32,.19,(30,35,42));egg(6.59,2.55,s*1.84,.093,.09,.065,(255,255,250));
        lift=.85*cos(phase);bend=.83*cos(phase-.57);root=V(.1,1.3,s*.95);wrist=root+V(1.5,6*sin(lift),s*6*cos(lift))
        for j in range(9):
            f=j/9;p=root+(wrist-root)*f;q=p+V(-4.4, .18+sin(lift)*1.8,s*(1.8+f));feather(p+V(1,0,0),q,.93,(162+j*3,177+j*3,191+j*3))
        feather(root+V(.5,.1,0),wrist+V(.85,.1,s*.6),1.22,(201,211,218),.58)
        egg(*wrist,1.6,.78,1.45,(192,204,214))
        for j in range(7):
            f=j/6;p=wrist+V(-1.95*f,.1,-s*.45*f);q=p+V(-1.8-4*f,(8.4-3*f)*sin(bend),s*(8.4-3*f)*cos(bend));feather(p,q,.82,(89+12*j,105+11*j,122+11*j));feather(p+(q-p)*.50,q,.66,(42,51,64));feather(p+(q-p)*.83,q,.41,(239,242,236),.33)
    return Image.fromarray(img).resize((CELL,CELL),Image.Resampling.LANCZOS)
atlas=Image.new('RGBA',(6*CELL,4*CELL))
for i in range(24):atlas.paste(frame(i*pi/12),(i%6*CELL,i//6*CELL))
atlas.save(Path(__file__).resolve().parents[1]/'web/assets/gull-flight.webp',lossless=True)
