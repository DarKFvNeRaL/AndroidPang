"""Bake the reference dog's shaded body and photo-textured articulated head.
Pillow + NumPy; source cutouts exclude people, backgrounds and screenshot UI.
"""
from pathlib import Path
from math import sin,cos,pi
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]; ART=ROOT/'art/harbor-dog'
N=360; SCALE=N/144; V=lambda *v:np.array(v,dtype=float)
def unit(v):return v/np.linalg.norm(v)
view=unit(V(.38,.16,.91));right=unit(np.cross(V(0,1,0),view));up=np.cross(view,right)
y,x=np.indices((N,N));plane=(x[:,:,None]-(N-1)/2)*right/(4*SCALE)+((N-1)/2-y[:,:,None])*up/(4*SCALE)
sun=unit(V(-.36,.87,.53));half=unit(view+sun)
fur=np.asarray(Image.open(ART/'coat.webp').convert('L'),dtype=float);fur=(fur-fur.mean())/255
portrait=Image.open(ART/'portrait.webp').convert('RGBA'); RES=Image.Resampling

def frame(i):
    bite=i>=32;ph=i*pi/16;chomp=sin(pi*(i-32)/15) if bite else 0
    gait=0.32 if bite else 1;bob=.45*cos(ph*2)*gait
    # Smooth-union distance field: the knees, chest, neck and tail flow into
    # the body instead of reading as a stack of separate geometric primitives.
    ell=[];tubes=[]
    def egg(pos,r):ell.append((np.array(pos),np.array(r),min(r)))
    def tube(a,b,r,s):tubes.append((a,b-a,1/np.dot(b-a,b-a),r,s-r))
    for side in [-1,1]:
        for fore in [-1,1]:
            a=ph+(0 if fore==1 else 2.7)+side*.72;stride=sin(a)*gait;lift=max(0,cos(a))*1.9*gait
            root=V(fore*4.9,.4+bob,side*1.65);knee=root+V(-fore*1.4+stride*1.1,-4.1,.36*side)
            ankle=V(fore*4.95+stride*3,-8.8+lift,side*2.08)
            tube(root,knee,1.75,1.10);tube(knee,ankle,1.07,.70);egg(ankle+V(.44,-.40,.02),(1.32,.68,.82))
    egg((-.4,1.2+bob,0),(7.85,3.35,2.76));egg((3.6,.5+bob,0),(3.52,3.72,2.82))
    tail=[V(-6.5,2.0+bob,0),V(-9.1,3+bob,1.1*sin(ph)),V(-11.45,4.7+bob,1.8*sin(ph)),V(-13.6,5.4+bob,2.5*sin(ph))]
    for j in range(3):tube(tail[j],tail[j+1],1.09-j*.29,.80-j*.29)
    dip=chomp*2.6;neck=V(5.8,5.6+bob-dip*.4,.1);tube(V(3.5,.6+bob,0),neck,2.77,2.06)
    def field(p):
        d=np.full(len(p),60.);k=.78
        for c,r,m in ell:
            v=(p-c)/r;b=(np.sqrt((v*v).sum(1))-1)*m;d=np.minimum(d,b)-np.maximum(k-np.abs(d-b),0)**2/(4*k)
        for c,v,iv,r,dr in tubes:
            q=p-c;t=np.clip((q@v)*iv,0,1);q=q-t[:,None]*v;b=np.sqrt((q*q).sum(1))-r-dr*t
            d=np.minimum(d,b)-np.maximum(k-np.abs(d-b),0)**2/(4*k)
        return d
    ids=np.arange(N*N);start=plane.reshape(-1,3);travel=np.zeros(N*N);hits=[]
    for _ in range(88):
        if not len(ids):break
        pos=start[ids]+(18-travel[ids,None])*view;dist=field(pos);hit=dist<.025;hits.extend(ids[hit]);travel[ids]+=dist
        ids=ids[(~hit)&(travel[ids]<36)]
    ids=np.array(hits);q=start[ids]+(18-travel[ids,None])*view
    n=np.stack([field(q+v)-field(q-v) for v in np.eye(3)*.025],axis=1);n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-7)
    X,Y,Z=q.T;Y=Y-bob;u=((X+Z*.2)*5).astype(int)%96;v=((Y-Z*.45)*7).astype(int)%96
    grain=1+.68*fur[v,u];saddle=np.clip((Y-1.0)*.22-(X+2)**2*.004,0,.70)
    coat=np.array([194,148,101])-(saddle[:,None]*[55,45,32]);bib=np.clip((X-5.15)*.83,0,1)*np.clip(1-np.abs(Y-.3)/4.0,0,1)
    coat=coat*(1-bib[:,None])+np.array([235,224,198])*bib[:,None]
    collar=(X>3.7)&(abs(Y-(4.45-dip*.4)+.34*(X-5.8))<.30);coat[collar]=[150,45,58]
    lam=np.maximum(0,n@sun);lit=coat*((.61+.39*lam)*grain)[:,None]+(n@half).clip(0,1)[:,None]**22*6
    img=np.zeros((N*N,4),np.uint8);img[ids,:3]=lit.clip(0,255);img[ids,3]=255;img=img.reshape(N,N,4)
    im=Image.fromarray(img)
    head=portrait.resize((round(40*SCALE),round(44*SCALE)),RES.LANCZOS).rotate(50+4*sin(ph)*gait-12*chomp,RES.BICUBIC,expand=True)
    # Register beneath the eyes rather than the tip of the muzzle; chin dips on bite.
    point=V(7.9,6.15+bob+.28*sin(ph)-dip,.9);cx=N/2+4*SCALE*np.dot(point,right);cy=N/2-4*SCALE*np.dot(point,up)
    im.alpha_composite(head,(round(cx-head.width*.5),round(cy-head.height*.50)))
    return im

if __name__=='__main__':
    # Trim transparent margins to keep decoded memory under 16 MiB.
    w,h=288,276
    atlas=Image.new('RGBA',(8*w,6*h))
    for i in range(48):
        im=frame(i);bounds=(28,30,28+w,30+h);l,t,r,b=im.getbbox()
        assert l>=bounds[0] and t>=bounds[1] and r<=bounds[2] and b<=bounds[3],(i,im.getbbox())
        atlas.paste(im.crop(bounds),(i%8*w,i//8*h))
    atlas.save(ROOT/'web/assets/harbor-dog.webp',lossless=True)
