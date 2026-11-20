"""Bake four small pickup materials. NumPy/Pillow, no runtime shader work."""
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]; N=256
Y,X=np.mgrid[-1:1:complex(N),-1:1:complex(N)]; rng=np.random.default_rng(1827)
def item(i):
    depth=np.full(X.shape,-2.);dye=np.zeros((*X.shape,3));shine=np.zeros_like(X);gloss=np.zeros_like(X)
    def surface(z,mask,color,spec=.19,power=24):
        front=mask&(z>depth);depth[front]=z[front];dye[front]=np.broadcast_to(color,dye.shape)[front];shine[front]=spec;gloss[front]=power
    def oval(x,y,z,w,h,d,col,angle=0,spec=.19):
        c,s=np.cos(angle),np.sin(angle);u=(X-x)*c+(Y-y)*s;v=(Y-y)*c-(X-x)*s;t=1-(u/w)**2-(v/h)**2
        surface(z+d*np.sqrt(np.maximum(0,t)),t>=0,col,spec)
    if i==0:
        u=X/.76;v=(Y-.12)/.73;t=1-u*u-v*v;n=np.sqrt(np.maximum(t,0));lon=np.arctan2(u,n);lat=np.arcsin(v.clip(-1,1))
        pores=np.maximum(0,np.cos(lon*116+2*np.sin(lat*47))*np.cos(lat*97))**6
        surface(.71*n-.004*pores,t>=0,np.array([255,149,18])-pores[:,:,None]*[26,24,10],.20,17)
        oval(.075,-.61,.16,.045,.14,.06,[106,74,34],.26)
        oval(.25,-.67,.23,.23,.093,.055,[65,151,42],-.48)
    elif i==1:
        v=(Y-.04)/.81;w=.7*(1-.42*v);u=X/w;t=1-u*u-v*v;n=np.sqrt(np.maximum(0,t));base=.51*n
        # Seed pockets follow the berry's taper and recede around its sides.
        shade=np.zeros_like(X);seeds=[]
        for row,sy in enumerate(np.arange(-.44,.80,.195)):
            vv=(sy-.04)/.81;width=.7*(1-.42*vv);cs=np.sqrt(max(0,1-vv*vv))
            for phi in np.arange(-1.25+(row%2)*.19,1.45,.40):
                sx=width*cs*np.sin(phi);sz=.51*cs*np.cos(phi);sw=.035*max(.44,np.cos(phi));sh=.052
                shade+=np.exp(-((X-sx)/(sw*1.5))**2-((Y-sy)/(sh*1.3))**2);seeds.append((sx,sy,sz,sw,sh))
        surface(base-.028*shade,t>=0,np.array([235,49,53])-shade[:,:,None]*[30,18,17],.28,18)
        for sx,sy,sz,sw,sh in seeds:oval(sx,sy,sz-.001,sw,sh,.013,[255,201,114],.16)
        for a in [-1.18,-.52,.02,.66,1.18]:oval(.18*np.sin(a),-.52-.04*np.cos(a),.38,.085,.27,.095,[83,154,50],a)
        oval(.04,-.70,.41,.045,.16,.06,[84,124,42],.35)
    elif i==2:
        # Bent and tapered cross sections, with lengthwise ridges on the peel.
        for t in np.linspace(0,1,165):
            x=-.85+1.53*t;y=.03+.40*np.sin(np.pi*t)-.69*t**3;r=.035+.19*np.sin(np.pi*t)**.75
            col=[252,195+21*np.sin(np.pi*t),46] if .045<t<.94 else [124,90,41]
            oval(x,y,.03*t,r,r*1.03,.84*r,col)
        band=np.exp(-((Y-(.08+.39*np.sin(np.pi*((X+.85)/1.53))-.69*((X+.85)/1.53)**3))/.021)**2)
        dye+=band[:,:,None]*[0,9,24]
        spots=rng.random(X.shape)>.988;dye[spots]*=.75
    else:
        # Continuous tapered coil: occlusion at the turns and a dry, matte
        # finish distinguish it from the glossy fruit even at pickup size.
        for t in np.linspace(0,1,265):
            a=t*5.5*np.pi+.7;r=.48*(1-t)**.78;thick=.29*(1-t)**.42+.038*(1-t)
            x=r*np.cos(a)-.14*t**8;y=.46-.94*t-.23*t**7;z=r*.67*np.sin(a)
            if thick>.003:oval(x,y,z,thick,thick*.83,thick,[166+17*t,96+11*t,54+4*t],spec=.09)
    mask=depth>-2
    # Broad pigment variation survives the small on-screen footprint; fine
    # material relief perturbs the surface normal instead of painting noise.
    grain=np.sin(17*X+9*Y)*np.cos(21*Y-5*depth)+.42*np.sin(35*X-27*Y+4*np.sin(9*Y))
    if i==0:
        cells=np.maximum(0,np.cos(62*lon+2*np.sin(19*lat))*np.cos(54*lat))**4
        skin=mask&(dye[:,:,1]<195)&(dye[:,:,0]>180);depth[skin]-=.014*cells[skin];dye[skin]+=grain[skin,None]*[3,10,4]
    elif i==1:
        flesh=mask&(dye[:,:,1]<100);dye[flesh]+=grain[flesh,None]*[14,5,5];depth[flesh]+=.004*grain[flesh]
    elif i==2:
        arc=.03+.40*np.sin(np.pi*(X+.85)/1.53)-.69*((X+.85)/1.53)**3
        rib=np.cos((Y-arc)*45+.5*np.sin(X*7));depth[mask]+=.009*rib[mask];dye[mask]+=rib[mask,None]*[3,6,9];dye[mask]-=np.maximum(0,grain[mask,None]-.55)*[18,27,14]
    else:
        depth[mask]+=.012*grain[mask];dye[mask]+=grain[mask,None]*[11,8,5]
    dzdy,dzdx=np.gradient(depth,2/N);normal=np.stack((-dzdx,-dzdy,np.ones_like(X)),axis=2);normal/=np.linalg.norm(normal,axis=2)[:,:,None]
    light=np.array([-.44,-.62,.65]);light/=np.linalg.norm(light);half=light+[0,0,1];half/=np.linalg.norm(half)
    lam=np.maximum(0,normal@light);spec=np.maximum(0,normal@half)**np.maximum(1,gloss);rim=(1-normal[:,:,2])**3
    occlusion=np.clip(np.roll(depth,(5,4),(0,1))-depth-.09,0,.7)
    color=dye*(.58+.49*lam-.38*occlusion)[:,:,None]+spec[:,:,None]*shine[:,:,None]*255+rim[:,:,None]*[10,14,19]
    # Warm harbor key, cool sky fill on the shadow rim, softer broad lobe
    # under the tight waxy highlights. Dry clumps stay comparatively matte.
    broad=np.maximum(0,normal@half)**8
    color+=broad[:,:,None]*[22,17,11]*(.37 if i==3 else 1)+rim[:,:,None]*(1-lam[:,:,None])*[11,18,27]
    color+=rng.normal(0,2.5 if i in (0,3) else 1.25,X.shape)[:,:,None]
    rgba=np.dstack([color.clip(0,255),255*mask]).astype('uint8');return Image.fromarray(rgba).resize((128,128),Image.Resampling.LANCZOS)
if __name__=='__main__':
    atlas=Image.new('RGBA',(512,128));
    for i in range(4):atlas.paste(item(i),(128*i,0))
    atlas.save(ROOT/'web/assets/gull-drops.webp',lossless=True)
