"""Bake the reference dog's shaded body and articulated head in a single lit distance field.
Pillow + NumPy; source cutouts exclude people, backgrounds and screenshot UI.
"""
from dog_ink import outlined
from pathlib import Path
from math import sin,cos,pi,atan2
import sys
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]; ART=ROOT/'art/harbor-dog'
N=450; SCALE=N/144; V=lambda *v:np.array(v,dtype=float)
def unit(v):return v/np.linalg.norm(v)
grid_y,grid_x=np.indices((N,N))
sun=unit(V(-.36,.87,.53))
# Dog-only material swatches: exact brow stripe, iris and leather from the
# close-up, dorsal guard hairs from the standing photograph. Bilinear sampling
# keeps the pigment fixed to the face through its turn and bite.
def swatch(name):return np.asarray(Image.open(ART/(name+'.webp')).convert('RGB'),float)
brow,eye,leather,sable,honey=map(swatch,('brow','illustrated-eye','nose','sable','honey-fur'))
def sample(im,u,v):
    h,w=im.shape[:2];x=u.clip(0,1)*(w-1);y=v.clip(0,1)*(h-1);i=x.astype(int);j=y.astype(int)
    a=(x-i)[:,None];b=(y-j)[:,None]
    return (1-b)*((1-a)*im[j,i]+a*im[j,(i+1).clip(0,w-1)])+b*((1-a)*im[(j+1).clip(0,h-1),i]+a*im[(j+1).clip(0,h-1),(i+1).clip(0,w-1)])

def mirror(x):return 1-np.abs(x%2-1)

def frame(i, sit=0., wag=0., bite_layer=None, gape=0., pivot=0., flight=None):
    # Orbit around the planted paws for the side-to-front half of a turn.
    # Mirror the strip to complete the pivot toward the opposite side.
    az=atan2(.91,.38)*(1-pivot);radius=np.hypot(.38,.91)
    view=unit(V(radius*cos(az),.16,radius*sin(az)))
    right=unit(np.cross(V(0,1,0),view));up=np.cross(view,right);half=unit(view+sun)
    plane=(grid_x[:,:,None]-(N-1)/2)*right/(4*SCALE)+((N-1)/2-grid_y[:,:,None])*up/(4*SCALE)
    bite=i>=32;ph=i*pi/16;chomp=sin(pi*(i-32)/15) if bite else 0
    gait=0.32 if bite else 1;bob=.45*cos(ph*2)*gait*(1-sit)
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
            if flight is not None:
                # Gather, drive off the hocks, tuck the wrists under the chest,
                # then reach with the forefeet and compress on touchdown.
                keys=[(0,0,0,0),(.13,-1,2,0),(.32,2.6,4,-3.6),(.52,1,5,1.8),(.78,3.4,2,2),(.92,-.6,1.6,0),(1,0,0,0)]
                reach,tuck,kick=[np.interp(flight,[k[0] for k in keys],[k[j] for k in keys]) for j in (1,2,3)]
                knee+=V(-fore*tuck*.46,tuck*.25,0)
                ankle+=V((reach if fore>0 else kick)+side*.14*tuck,tuck,0)
            if sit:
                # Haunches sink, hocks fold forward and forepaws brace.
                def mix(a,b):return a+(b-a)*sit
                root=mix(root,V(fore*4.35, -5.2 if fore<0 else .8,side*1.65))
                knee=mix(knee,V(-2.2 if fore<0 else 4.6,-6.7 if fore<0 else -3.8,side*2.18))
                ankle=mix(ankle,V(-3.2 if fore<0 else 5.15,-8.95,side*2.16))
            tube(root,knee,1.64,1.00);tube(knee,ankle,.96,.60);egg(ankle+V(.42,-.30,.02),(1.23,.56,.74))
            # Slightly separated toe tips instead of round boot-like paws.
            for toe in (-1,0,1):egg(ankle+V(1.09-.13*abs(toe),-.44,.34*toe),(.49,.33,.27))
    if sit:
        tube(V(-5.1,1+bob-6.7*sit,0),V(4,.98+bob+.36*sit,0),3.04,3.28)
        egg((-4.95,1.04+bob-6.55*sit,0),(3.15,3.32,2.79))
    else:egg((-.4,1.2+bob,0),(7.85,3.35,2.76))
    egg((3.6,.5+bob,0),(3.52,3.72,2.82))
    tail=[V(-6.5,2.0+bob,0),V(-10.1,2.2+bob,1.1*sin(ph)),V(-13.45,3.45+bob,1.8*sin(ph)),V(-14.9,5.9+bob,2.3*sin(ph)),V(-14.65,8.25+bob,2.5*sin(ph)),V(-13.45,9.5+bob,2.65*sin(ph))]
    for j,point in enumerate(tail):
        t=j/(len(tail)-1);point[1]-=sit*(6.9+5*t);point[0]+=sit*t*(2+1.5*(1-cos(wag)));point[2]+=sit*t*5.7*sin(wag)
    # Kika's brush tail: a full middle, fine tip and overlapping feathering
    # following the same wag path in run, sit and braced poses.
    # Runtime body scale includes two 10% increases. Invert the extra scale
    # about the tail root so the brush still has its former world dimensions.
    tail=[tail[0]+(p-tail[0])/(1.10**2) for p in tail]
    plume=np.array([1.05,1.48,1.72,1.43,.76,.10])/(1.10**2)
    for j in range(len(plume)-1):
        a,b=tail[j:j+2];tube(a,b,plume[j],plume[j+1])
        t=.58;c=a+(b-a)*t;fringe=(1-(j+t)/(len(plume)-1))*.55+.45
        tube(c,c+(b-a)*.69+V(-.55*j,-1.95*fringe,.24*cos(j+t))/1.10,1.12*fringe/1.10,.1/1.10)
    dip=chomp*2.6;neck=V(5.8,5.6+bob-dip*.4,.1);tube(V(3.5,.6+bob,0),neck,2.77,2.06)
    # Forward, up and cheek axes rotate together about the top of the neck.
    # The nose follows the skull during a bite; the lower jaw hinges separately.
    yaw=.92+.06*sin(ph)*gait;pitch=-.25+.045*sin(ph)*gait-.40*chomp
    yaw*=1-pivot
    if bite_layer: yaw=.30;pitch=.08
    fwd=V(cos(pitch)*cos(yaw),sin(pitch),cos(pitch)*sin(yaw));side=V(-sin(yaw),0,cos(yaw));vert=np.cross(side,fwd)
    basis=np.array([fwd,vert,side]).T;origin=neck+V(.24,.37,.04);head_scale=1.16
    # (local centre, radii, material, smooth union radius). Ears are two
    # overlapping surfaces with asymmetric folded tips.
    parts=[((.64,.40,0),(3.08,2.57,2.32),'skull',1.05),
           ((2.08,-.14,0),(2.18,1.83,1.98),'cheek',.8),
           ((3.79,-.56,0),(2.24,1.03,1.23),'bridge',.58),
           ((3.82,-1.26-.62*chomp,0),(2.12,.53,1.02),'jaw',.34),
           ((5.78,-.46,0),(.71,.69,1.00),'nose',.08)]
    for sign in (-1,1):
        # Semi-pricked ears with an outward-canted tip; the ear nearer the
        # viewer folds sooner, as in the standing reference.
        fold=.56 if sign>0 else .23
        parts.extend([((-.88,2.87-fold*.4,sign*1.68),(.75,1.44-fold,1.03),'ear',.37),
                      ((-1.00,3.24-fold*.75,sign*(2.04+fold)),(.66,.55-fold*.3,.91),'tip',.18),
                      ((2.64,.88,sign*1.53),(.90,.84,.47),'socket',.19),
                      ((2.78,.91,sign*1.65),(.81,.74,.44),'eye',.025)])
    if bite_layer=='head':
        # A hinged, toothy cartoon grin; the lower gum, tongue and lower
        # teeth travel with the jaw, not with the tip of the nose.
        parts=[p for p in parts if p[2]!='jaw'];ell.clear();tubes.clear()
        def lower(pos):
            x,y,z=pos;cx,cy=1.65,-.65;a=-.12-.86*gape
            return (cx+(x-cx)*cos(a)-(y-cy)*sin(a),cy+(x-cx)*sin(a)+(y-cy)*cos(a),z)
        for j in range(8):
            x=2+j*.52
            parts.extend([(lower((x,-1.36,0)),(.82,.49,1.06),'jaw',.24),
                          (lower((x,-1.02,0)),(.74,.28,.89),'tongue',.12)])
        for sign in [-1,1]:
            for j in range(5):
                x=3.0+.53*j
                parts.extend([((x,-1.39,sign*.81),(.28,.56 if j==4 else .35,.26),'ivory',.03),
                              (lower((x+.12,-.90,sign*.78)),(.25,.34,.23),'ivory',.03)])
    if bite_layer=='body':parts=[]
    parts=[(np.array(c),np.array(r),mat,k) for c,r,mat,k in parts]
    def field(p,materials=False):
        d=np.full(len(p),60.);k=.78
        for c,r,m in ell:
            v=(p-c)/r;b=(np.sqrt((v*v).sum(1))-1)*m;d=np.minimum(d,b)-np.maximum(k-np.abs(d-b),0)**2/(4*k)
        for c,v,iv,r,dr in tubes:
            q=p-c;t=np.clip((q@v)*iv,0,1);q=q-t[:,None]*v;b=np.sqrt((q*q).sum(1))-r-dr*t
            d=np.minimum(d,b)-np.maximum(k-np.abs(d-b),0)**2/(4*k)
        # Evaluate fine features only in a conservative head bounding box.
        mask=(p[:,0]>origin[0]-5)&(p[:,0]<origin[0]+8)&(p[:,1]>origin[1]-5)&(p[:,1]<origin[1]+6)&(np.abs(p[:,2])<8)
        if bite_layer=='body':
            return np.zeros(len(p),int) if materials else d
        outside=p[~mask]-origin-V(1,0,0);d[~mask]=np.minimum(d[~mask],np.maximum(.5,np.sqrt((outside*outside).sum(1))-7.6))
        local=(p[mask]-origin)@basis/head_scale;dh=d[mask];which=np.zeros(len(dh),int)
        for idx,(c,r,mat,k) in enumerate(parts,1):
            v=(local-c)/r
            if mat=='ear':
                h=v[:,1].clip(-1,1);v[:,2]=(v[:,2]-.88*h*np.sign(c[2]))/(1-.56*h);v[:,0]+=h*.43
            if mat=='tip':
                outward=v[:,2]*np.sign(c[2]);v[:,1]=(v[:,1]+.37*outward)/np.maximum(.42,.92-.36*outward)
            b=(np.sqrt((v*v).sum(1))-1)*min(r)*head_scale;which[b<dh]=idx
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
    X,Y,Z=q.T;Y=Y-bob
    # Let the short hair follow the flank; do not tile the reference photo as
    # flat screen noise. Countershade from a sable spine to an ochre belly.
    flank=sample(sable,mirror((Y*.31+Z*.18)),mirror(-X*.22+Y*.08));hair=(flank-flank.mean(axis=0))*.60
    saddle=np.clip((Y-.15)*.24-(X+.6)**2*.004,0,.93)
    coat=np.array([195,139,79])-saddle[:,None]*[52,46,30]+hair
    painted=sample(honey,mirror(Y*.23+Z*.17),mirror(X*.13-Y*.12))
    coat=coat*.50+painted*.50
    # Flow golden locks along the curved brush rather than across its width.
    if bite_layer!='head':
        near=np.full(len(q),np.inf);grain=np.zeros(len(q));tip=np.zeros(len(q))
        for j,(a,b) in enumerate(zip(tail,tail[1:])):
            v=b-a;u=np.clip((q-a)@v/(v@v),0,1);off=q-a-u[:,None]*v
            d=(off*off).sum(1);keep=d<near;near[keep]=d[keep]
            cross=unit(V(-v[1],v[0],0));along=j+u[keep]
            strand=(off[keep]@cross)*1.8+off[keep,2]*.75+.45*np.sin(along*1.6)
            grain[keep]=np.sin(strand*5)+.5*np.sin(strand*9+.5*along)
            tip[keep]=along/(len(tail)-1)
        brush=np.clip((-X-7)*.6,0,1)*np.clip((7-near)*.8,0,1)
        coat+=brush[:,None]*(grain[:,None]*[14,11,7]+tip[:,None]*[34,27,14])
        charcoal=np.clip((tip-.71)*9+grain*.19,0,1)*brush
        coat+=(np.array([31,28,29])+grain[:,None]*3-coat)*charcoal[:,None]
    bib=np.clip((X-4.28)*.76,0,1)*np.clip(1-abs(Y-.42)/3.2,0,1)
    coat+=bib[:,None]*[42,56,65]; toes=(Y<-8.65)&(X>2.8);coat[toes]+=[25,28,27]
    loc=(q-origin)@basis/head_scale;fx,fy,fz=loc.T;labels=field(q,True)
    ids_for=lambda name:np.isin(labels,[j for j,part in enumerate(parts,1) if part[2]==name])
    mask=labels>0;nl=n@basis
    # The photographed widow's peak and golden brow wrap over the frontal
    # dome. Fade out onto the nape rather than outlining a photo cutout.
    weight=mask*np.clip((fy-.48)*.92,0,1)*np.clip((fx+2)*.65,0,1)
    # A darker central blaze narrows towards the stop between the eyes.
    blaze=np.exp(-(fz/(.31+.18*np.maximum(0,fy)))**2)*np.clip((fy-.66)*1.7,0,1)
    coat-=blaze[:,None]*mask[:,None]*[40,34,24]
    pigment=sample(brow,.51-fz*.22,.98-.34*(fy-.6)+.11*(fx-2.4));coat+=(pigment*1.14-coat)*(weight*.82)[:,None]
    # Raised tan brow pads, pale whisker bed, dark eye liner and fine jawline.
    browpads=np.exp(-((fx-2.8)/1.28)**2-((fy-1.58)/.53)**2);coat+=browpads[:,None]*[30,25,16]
    whisker=mask*np.clip((fx-3.0)/2,0,1)*np.clip((-fy+.18)*1.3,0,1);coat+=whisker[:,None]*[26,37,45]
    line=mask*np.exp(-((fy+1.27-.05*(fx-3.4))/.10)**2)*np.clip((fx-3.)*2,0,1)*np.clip((5.8-fx)*2,0,1);coat-=line[:,None]*[60,52,42]
    ears=ids_for('ear')|ids_for('tip');inside=ears*np.clip((nl[:,0]-.2)*1.6,0,1);coat-=inside[:,None]*[63,54,31];coat[ids_for('jaw')]=[208,188,158]
    coat[ids_for('socket')]=[61,40,27];eyes=ids_for('eye');nose=ids_for('nose')
    # Project each real iris into its sculpted socket (eye plane is oblique to
    # the skull axis), not over the surrounding face. Keep native catchlights.
    ex=((fx-2.78)*.73-(abs(fz)-1.65)*.68)/.78;ey=(fy-.91)/.74
    coat[eyes]=sample(eye,(.50-.48*ex)[eyes],(.50-.47*ey)[eyes])*1.24
    catchlight=eyes*np.exp(-((ex-.12)/.17)**2-((ey-.32)/.17)**2);coat+=catchlight[:,None]*[160,155,143]
    coat[nose]=sample(leather,(.5-fz*.46)[nose],(.46-(fy+.46)*.70)[nose])*1.35+[12,10,9]
    nostril=nose*np.exp(-((abs(fz)-.57)/.22)**2-((fy+.48)/.13)**2)*np.clip(nl[:,0],0,1);coat*=1-.76*nostril[:,None]
    if bite_layer=='head':
        coat[ids_for('ivory')]=[255,245,207];coat[ids_for('tongue')]=[219,78,95]
    lam=np.maximum(0,n@sun);lit=coat*(.65+.43*lam)[:,None]+(n@half).clip(0,1)[:,None]**25*(5+30*(eyes|nose)[:,None])
    # Soft cel-shaded contour echoes the reference's ink without tracing
    # polygons or flattening the glossy eyes and nose.
    rim=(1-np.clip(n@view,0,1))**5;lit*=1-.26*rim[:,None]
    img=np.zeros((N*N,4),np.uint8);img[ids,:3]=lit.clip(0,255);img[ids,3]=255;img=img.reshape(N,N,4)
    # Supersample the silhouette and resolve in premultiplied alpha; keep the
    # existing atlas layout and avoid inflating decoded memory on the handset.
    return Image.fromarray(img).resize((360,360),Image.Resampling.BOX)

if __name__=='__main__':
    # Trim transparent margins to keep decoded memory under 16 MiB.
    w,h=312,276
    def bake(name,count,cols,render):
        atlas=Image.new('RGBA',(cols*w,((count+cols-1)//cols)*h))
        for i in range(count):
            im=render(i);bounds=(4,30,4+w,30+h);l,t,r,b=im.getbbox()
            assert l>=bounds[0] and t>=bounds[1] and r<=bounds[2] and b<=bounds[3],(i,im.getbbox())
            atlas.paste(outlined(im.crop(bounds)),(i%cols*w,i//cols*h))
        atlas.save(ROOT/'web/assets'/name,lossless=True)
    if '--action-only' in sys.argv:
        def sheet(name,n,cols,size,box,render):
            w,h=size;out=Image.new('RGBA',(cols*w,((n+cols-1)//cols)*h))
            for i in range(n):
                cell=outlined(render(i).crop(box));out.paste(cell,(i%cols*w,i//cols*h))
            out.save(ROOT/'web/assets'/name,lossless=True)
        full=(4,30,316,306)
        sheet('dog-pivot.webp',9,3,(312,276),full,lambda i:frame(i,pivot=i/8))
        sheet('dog-flight.webp',16,4,(312,276),full,lambda i:frame(32,bite_layer='body',flight=i/15))
        sheet('dog-chomp.webp',16,4,(144,144),(181,62,325,206),lambda i:frame(32,bite_layer='head',gape=i/15))
        sys.exit()
    if '--chomp-only' in sys.argv:
        # Fixed registration across bites: original master origin (180,281)
        # is at the paws, (229,133) at the neck. No full-frame canvas copies
        # or runtime mesh work when an airborne ball is eaten.
        out=Image.new('RGBA',(4*144,4*144))
        for i in range(16):
            head=frame(32,bite_layer='head',gape=i/15);box=(181,62,325,206)
            l,t,r,b=head.getbbox();assert l>=box[0] and t>=box[1] and r<=box[2] and b<=box[3],head.getbbox()
            out.paste(outlined(head.crop(box)),(i%4*144,i//4*144))
        out.save(ROOT/'web/assets/dog-chomp.webp',lossless=True)
        outlined(frame(32,bite_layer='body').crop((4,30,316,306))).save(ROOT/'web/assets/dog-braced.webp',lossless=True)
        sys.exit()
    # Only the dog-sitting sheet is still shipped: the gameplay dog is the
    # Kika sculpt (tools/sculpt_lod.py), which replaced the sprite atlases.
    bake('dog-sit.webp',24,8,lambda i:frame(0,min(1,(i+1)/8),max(0,i-8)*pi/8))
