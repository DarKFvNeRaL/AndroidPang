"""Bake a galloping corgi with ray-lit fur, articulated paws and a wagging tail (NumPy/Pillow)."""
from pathlib import Path
import numpy as np
from PIL import Image
from math import sin, cos, pi

N=144
V=lambda *xyz:np.array(xyz,dtype=float)
def unit(v):return v/np.linalg.norm(v)
# Three-quarter view reveals both ears and the four separate legs.
view=unit(V(.48,.19,.85));right=unit(np.cross(V(0,1,0),view));up=np.cross(view,right)
y,x=np.indices((N,N));plane=(x[:,:,None]-N/2)*right*36/N+(N/2-y[:,:,None])*up*36/N
sun=unit(V(-.4,.82,.42));half=unit(sun+view)
def frame(phase,bite=False):
    depth=np.full((N,N),-1e5);img=np.zeros((N,N,4),dtype=np.uint8)
    def oval(center,axes,col,gloss=.08):
        M=np.linalg.inv(np.array(axes).T);o=(plane-center)@M.T;d=M@view
        b=o@d;a=d@d;disc=b*b-a*((o*o).sum(2)-1);z=(-b+np.sqrt(np.maximum(0,disc)))/a;ok=(disc>=0)&(z>depth)
        if not ok.any():return
        depth[ok]=z[ok];n=(o[ok]+z[ok,None]*d)@M;n/=np.linalg.norm(n,axis=1)[:,None];lam=np.maximum(0,n@sun);spec=np.maximum(0,n@half)**24
        local=(o[ok]+z[ok,None]*d);grain=1+.035*np.sin(local[:,0]*84+local[:,1]*27)*np.sin(local[:,2]*53+local[:,1]*19) if gloss<.15 else 1
        # Sable saddle fades into the flanks; creamy ruff and muzzle remain light.
        coat=np.array(col)
        if center[0]==-.8 and col==gold:
            saddle=np.clip((local[:,1]+.25-local[:,0]**2*.95)*1.35,0,1)[:,None]
            coat=coat*(1-saddle)+np.array([130,77,50])*saddle
        lit=coat*np.asarray(grain).reshape(-1,1)*(.58+.41*lam[:,None])+np.array([12,18,27])*(1-lam[:,None])+255*gloss*spec[:,None];img[ok,:3]=lit.clip(0,255);img[ok,3]=255
    def egg(x,y,z,a,b,c,col,gloss=.08):oval(V(x,y,z),[V(a,0,0),V(0,b,0),V(0,0,c)],col,gloss)
    gold=(203,122,56);cream=(251,231,192); dark=(43,38,41); scarf=(36,153,179)
    def limb(p,q,w,col):
        v=(q-p)/2;side=unit(np.cross(v,V(0,0,1)));oval((p+q)/2,[v,side*w,unit(np.cross(side,v))*w],col)
    bob=.5*cos(2*phase);nod=.48*sin(phase)+bob-(1.5 if bite else 0)
    for side in [-1,1]:
        for end in [-1,1]:
            st=sin(phase+(0 if end>0 else 2.8)+side*.65);foot=end*4.7+st*2.35
            knee=V(end*4.7+st*.8,-4+bob,side*2.25);paw=V(foot,-8+max(0,st)*1.8,side*2.55)
            limb(knee+V(0,2,0),paw,1.45,gold);egg(*(paw+V(.55,0,0)),1.65,.92,1.16,cream)
    egg(-.8,-1+bob,0,7.7,3.9,3.35,gold);egg(-.8,-2.5+bob,0,6.3,2.55,3.1,cream)
    tail=V(-10,3.6+bob,1.6*sin(phase));limb(V(-5.6,-1+bob,0),tail,1.9,gold);egg(*tail,1.1,1.52,1.1,cream)
    egg(4.75,.7+nod,0,3.3,4,3.42,cream);egg(5.1,1.9+nod,0,3.48,1.15,3.49,scarf)
    egg(6.3,4.9+nod,0,4.35,3.7,3.7,gold)
    for side in [-1,1]:
        # Taper each ear to a point; inset a smaller warm inner ear.
        for j in range(12):
            f=j/12;xx=5.25-f*.9;yy=7.1+nod+j*.34;zz=side*(2+f*.95)
            egg(xx,yy,zz,1.82*(1-f)+.12,.73,1.23*(1-f)+.13,gold)
            if 1<j<10:egg(xx+.72*(1-f),yy,zz+side*.67*(1-f),1.18*(1-f),.49,.68*(1-f),(202,135,126))
        egg(8.08,5.55+nod,side*2.97,.88,.98,.51,dark,.28);egg(8.38,5.94+nod,side*3.32,.26,.26,.16,(255,249,222),.32)
        egg(7.98,7+nod,side*2.58,.7,.36,.4,(243,204,146));egg(8,3.6+nod,side*2.25,2.05,1.3,1.22,cream)
    egg(9.76,2.5+nod-(.65 if bite else 0),0,1.95,.8,1.5,dark)
    egg(10.5,2.45+nod-(.75 if bite else 0),.38,1.22,.5,.9,(239,138,140));egg(9.8,3.7+nod,0,2.22,1.14,1.63,cream)
    egg(11.65,4+nod,0,.85,.7,1,(40,36,41),.26);egg(8.91,6+nod,0,.72,1.4,1.45,cream)
    return Image.fromarray(img)
atlas=Image.new('RGBA',(6*N,4*N))
for i in range(24):atlas.paste(frame(i*pi/8,i>=16),(i%6*N,i//6*N))
atlas.save(Path(__file__).resolve().parents[1]/'web/assets/corgi.webp',lossless=True)
