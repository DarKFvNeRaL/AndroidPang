"""Bake the reference dog's shaded body and articulated head in a single lit distance field.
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
# Use the photograph as pigment, never as a silhouette. Forehead fur and
# the sable crown marking wrap over the live normals of the sculpted head.
portrait=np.asarray(Image.open(ART/'portrait.webp').convert('RGB'),float)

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
    # Forward, up and cheek axes rotate together about the top of the neck.
    # The nose follows the skull during a bite; the lower jaw hinges separately.
    yaw=.50+.045*sin(ph)*gait;pitch=-.18+.055*sin(ph)*gait-.40*chomp
    fwd=V(cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw));side=V(-sin(yaw),0,cos(yaw));vert=np.cross(side,fwd)
    basis=np.array([fwd,vert,side]).T;origin=neck+V(.25,.47,.04)
    # (local centre, radii, material, smooth union radius). Ears are two
    # overlapping folds with a low hanging tip, not upright corgi triangles.
    parts=[((.64,.40,0),(3.03,2.48,2.17),'skull',1.05),
           ((2.08,-.14,0),(2.12,1.60,1.79),'cheek',.8),
           ((3.59,-.57,0),(2.06,1.08,1.26),'bridge',.58),
           ((3.54,-1.22-.62*chomp,0),(1.84,.55,1.05),'jaw',.34),
           ((5.35,-.40,0),(.64,.56,.91),'nose',.08)]
    for sign in (-1,1):
        parts.extend([((-.89,1.74,sign*1.5),(1.24,1.36,.77),'ear',.43),
                      ((-1.18,2.34,sign*2.00),(1.09,.61,.89),'ear',.25),
                      ((-1.28,1.47,sign*2.40),(1.02,1.35,.46),'fold',.16),
                      ((2.27,.60,sign*1.62),(.65,.56,.34),'socket',.23),
                      ((2.41,.64,sign*1.79),(.54,.41,.28),'eye',.02)])
    parts=[(np.array(c),np.array(r),mat,k) for c,r,mat,k in parts]
    def field(p,materials=False):
        d=np.full(len(p),60.);k=.78
        for c,r,m in ell:
            v=(p-c)/r;b=(np.sqrt((v*v).sum(1))-1)*m;d=np.minimum(d,b)-np.maximum(k-np.abs(d-b),0)**2/(4*k)
        for c,v,iv,r,dr in tubes:
            q=p-c;t=np.clip((q@v)*iv,0,1);q=q-t[:,None]*v;b=np.sqrt((q*q).sum(1))-r-dr*t
            d=np.minimum(d,b)-np.maximum(k-np.abs(d-b),0)**2/(4*k)
        # Evaluate fine features only in a conservative head bounding box.
        mask=(p[:,0]>origin[0]-5)&(p[:,0]<origin[0]+8)&(p[:,1]>origin[1]-5)&(p[:,1]<origin[1]+5)&(np.abs(p[:,2])<8)
        outside=p[~mask]-origin-V(1,0,0);d[~mask]=np.minimum(d[~mask],np.maximum(1.,np.sqrt((outside*outside).sum(1))-6.0))
        local=(p[mask]-origin)@basis;dh=d[mask];which=np.zeros(len(dh),int)
        for idx,(c,r,mat,k) in enumerate(parts,1):
            v=(local-c)/r
            if mat=='fold': # triangular pinna tapering to a swept-back tip
                h=v[:,1].clip(-1,1);v[:,0]=(v[:,0]-.40*h)/(.72+.35*h);v[:,2]=(v[:,2]+.68*h*np.sign(c[2]))*.92
            b=(np.sqrt((v*v).sum(1))-1)*min(r);which[b<dh]=idx
            dh=np.minimum(b,dh)-np.maximum(k-np.abs(b-dh),0)**2/(4*k)
        d[mask]=dh
        if materials:
            labels=np.zeros(len(p),int);labels[mask]=which;return labels
        return d
    ids=np.arange(N*N);start=plane.reshape(-1,3);travel=np.zeros(N*N);hits=[]
    for _ in range(88):
        if not len(ids):break
        pos=start[ids]+(18-travel[ids,None])*view;dist=field(pos);hit=dist<.025;hits.extend(ids[hit]);travel[ids]+=dist
        ids=ids[(~hit)&(travel[ids]<36)]
    ids=np.array(hits);q=start[ids]+(18-travel[ids,None])*view
    n=np.stack([field(q+v)-field(q-v) for v in np.eye(3)*.025],axis=1);n/=np.maximum(np.linalg.norm(n,axis=1)[:,None],1e-7)
    X,Y,Z=q.T;Y=Y-bob;u=((X+Z*.2)*5).astype(int)%96;v=((Y-Z*.45)*7).astype(int)%96
    grain=1+.98*fur[v,u];saddle=np.clip((Y-1.0)*.22-(X+2)**2*.004,0,.70)
    coat=np.array([194,148,101])-(saddle[:,None]*[55,45,32]);bib=np.clip((X-5.15)*.83,0,1)*np.clip(1-np.abs(Y-.3)/4.0,0,1)
    coat=coat*(1-bib[:,None])+np.array([235,224,198])*bib[:,None]
    loc=(q-origin)@basis;fx,fy,fz=loc.T;labels=field(q,True)
    ids_for=lambda name:np.isin(labels,[j for j,part in enumerate(parts,1) if part[2]==name])
    # Cross-fade the forehead sample into the tan pelt over the nape and
    # cheeks. It supplies hair/markings, not independent photographic light.
    nlocal=n@basis;blend=np.clip((fx+2.4)/2,0,1)*np.clip((fy+.9)/1.65,0,1)*np.clip(nlocal[:,1]+.32,0,1)*np.clip((5.2-fx)/1.9,0,1)*np.clip((Z+4)/2,0,1)
    blend*=np.clip((q[:,1]-origin[1]+.35),0,1)
    u=np.clip((160+fz*46-fx*8).astype(int),50,280);v=np.clip((90+fx*14+fz*7).astype(int),52,146);pigment=portrait[v,u]
    coat+=blend[:,None]*(np.clip(pigment,[70,44,29],[233,189,143])-coat)*.82
    # A sable muzzle, cream lower lip and darker velvet inside each ear.
    muzzle=np.clip((fx-2.95)/2.4,0,1)*np.clip((fy+2)*2,0,1)*np.clip(2-fy,0,1);coat-=muzzle[:,None]*[62,57,47]
    # Pale whisker pads, tan eyebrow and dark lower lip break up the profile.
    cheek=np.exp(-((fx-3.9)/1.18)**2-((fy+.68)/.56)**2);coat+=cheek[:,None]*[36,33,26]
    brow=np.exp(-((fx-2.43)/.78)**2-((fy-1.35)/.44)**2);coat+=brow[:,None]*[32,25,16]
    line=np.exp(-((fy+1.27-.05*(fx-3.4))/.095)**2)*np.clip((fx-2.9)*2,0,1)*np.clip((5.25-fx)*2,0,1);coat-=line[:,None]*[60,52,42]
    for mat,color in [('fold',[146,94,60]),('socket',[76,48,36]),('jaw',[182,145,111]),('nose',[49,43,41])]:coat[ids_for(mat)]=color
    eyes=ids_for('eye');eyex=(fx-2.41)/.48;eyey=(fy-.64)/.42
    iris=np.sqrt(((eyex-.20)*1.23)**2+eyey**2);coat[eyes]=[47,34,28];coat[eyes&(iris<.79)]=[152,99,51];coat[eyes&(iris<.45)]=[27,23,22]
    glint=eyes&((eyex-.08)**2+(eyey-.32)**2<.040);coat[glint]=[255,244,218]
    lam=np.maximum(0,n@sun);lit=coat*((.55+.48*lam)*grain)[:,None]+(n@half).clip(0,1)[:,None]**22*(6+32*(eyes|ids_for('nose'))[:,None]);lit[glint]=coat[glint]
    img=np.zeros((N*N,4),np.uint8);img[ids,:3]=lit.clip(0,255);img[ids,3]=255;img=img.reshape(N,N,4)
    return Image.fromarray(img)

if __name__=='__main__':
    # Trim transparent margins to keep decoded memory under 16 MiB.
    w,h=288,276
    atlas=Image.new('RGBA',(8*w,6*h))
    for i in range(48):
        im=frame(i);bounds=(28,30,28+w,30+h);l,t,r,b=im.getbbox()
        assert l>=bounds[0] and t>=bounds[1] and r<=bounds[2] and b<=bounds[3],(i,im.getbbox())
        atlas.paste(im.crop(bounds),(i%8*w,i//8*h))
    atlas.save(ROOT/'web/assets/harbor-dog.webp',lossless=True)
