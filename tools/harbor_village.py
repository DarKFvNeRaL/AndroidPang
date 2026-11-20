"""Offline 2.5D relight of a painted waterfront. Coordinates in the source
painting are relative to row 65. Nothing in here runs on the handset."""
import numpy as np
from PIL import Image, ImageDraw


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-8)


def ease(v):
    v = np.clip(v, 0, 1)
    return v*v*(3-2*v)


# Window recesses are traced individually; do not make trees and dark rocks
# shine just because they happen to have the same color as a window.
PANES = [(121,135),(128,135),(119,175),(127,176),(136,177),(193,146),
         (206,147),(218,148),(267,154),(236,170),(214,185),(249,185),
         (273,198),(292,204),(300,205),(308,206),(241,218),(248,219),
         (254,219),(213,234),(221,235),(151,249),(164,249),(150,270),
         (164,270),(181,268),(163,218),(171,219),(181,220)]


def harbor_village(frame, base, cx, cy, color, dark):
    h,w = frame.shape[:2]
    # Localized plate on the far headland, reusing the painted architecture.
    # Paint the settlement only, not another copy of the background sky.
    top,left=237,1130
    yy,xx=np.mgrid[top:445,left:w]; u=105+(w-1-xx)/.80; v=(yy-212)/.69
    horizon=[(105,108),(110,71),(116,125),(132,129),(136,150),(141,106),
             (147,148),(157,154),(165,158),(174,151),(185,151),(185,135),
             (190,126),(201,119),(204,116),(205,109),(207,119),(214,122),
             (223,133),(226,152),(238,152),(258,173),(259,146),(265,136),
             (268,130),(277,145),(278,182),(307,189),(315,195),(322,177),
             (329,224),(336,196),(343,249),(356,249),(361,284),(373,291),
             (383,304),(392,338),(404,349),(409,360),(416,365)]
    ridge=np.interp(u,*zip(*horizon)); shore=np.interp(xx,[1130,1140,1170,1195,1215,1260,1300,1320,1336,1375],[414,423,415,401,405,381,382,376,359,348])
    mask=ease((v-ridge+.7)/1.7)*ease((415-u)/12)*ease((shore+18-yy)/17)
    # Bilinear sample the left bank's *current grade*, not its original sunset.
    def sample(image,x,y):
        x=np.clip(x,0,image.shape[1]-1.01); y=np.clip(y,0,image.shape[0]-1.01)
        i=x.astype(int);j=y.astype(int); a=(x-i)[...,None];b=(y-j)[...,None]
        return (1-b)*(image[j,i]*(1-a)+image[j,i+1]*a)+b*(image[j+1,i]*(1-a)+image[j+1,i+1]*a)
    paint=sample(frame,u,65+v); albedo=sample(base,u,65+v)
    # Right bank is further away: lose some near-bank contrast in the sea haze.
    haze=frame[int(.50*h),int(.82*w)]
    paint=.85*paint+.15*haze
    receiver=np.zeros_like(xx,dtype=float); nx=np.zeros_like(receiver);ny=nx.copy();rough=nx.copy()
    def surface(m,x,y,strength,blur):
        nonlocal receiver,nx,ny,rough
        nx=np.where(m,x,nx);ny=np.where(m,y,ny);rough=np.where(m,blur,rough);receiver=np.where(m,strength,receiver)
    # Terracotta roof planes: only the painted tile region above each eave.
    def polygon(points):
        im=Image.new('1',(w-left,445-top)); ImageDraw.Draw(im).polygon([(w-1-left-(x-105)*.80,212-top+y*.69) for x,y in points],fill=1);return np.asarray(im)
    roofs=[[(108,148),(130,152),(147,160),(143,165),(108,156)],[(174,151),(191,154),(202,168),(189,168)],[(203,169),(221,153),(238,153),(221,169)],[(273,184),(289,184),(310,190),(315,197),(286,191)],[(226,203),(253,205),(261,216),(235,214)],[(127,220),(157,221),(174,233),(140,236)],[(144,201),(180,202),(189,211),(152,209)]]
    for i,points in enumerate(roofs):surface(polygon(points),-.70+.042*(i%3),.56+.065*(i%4),.48,.19)
    # Copper dome: curved normals give a genuinely moving specular locus.
    dx=(u-205)/21;dy=(v-137)/19
    dome=(dx*dx+dy*dy<1)&(v<=137);surface(dome,-dx,np.clip(-dy,0,1),.91,.125)
    for i,(x,y) in enumerate(PANES):
        pane=((abs(u-x)<2.1)&(abs(v-y)<3.6)&(albedo.mean(axis=-1)<.62))
        surface(pane,-.93+.064*(i%8),.21+.088*(i%7),.98,.145)
    # Orthographic incident eye ray (0,0,-1), single reflected ray per
    # material sample. Trace against the finite celestial disc at infinity;
    # a roughness lobe accounts for unresolved tiles / ripples in old glass.
    nz=np.sqrt(np.maximum(.025,1-nx*nx-ny*ny)); n=unit(np.stack([nx,ny,nz],axis=-1)); ray=2*n[...,2,None]*n;ray[...,2]-=1
    light=unit(np.stack([(cx-xx/w)*1.75,np.full_like(nx,(.54-cy)*1.85),np.full_like(nx,-.84)],axis=-1))
    angle=np.arccos(np.clip((ray*light).sum(axis=-1),-1,1)); disc=np.exp(-.5*(np.maximum(0,angle-.043)/np.maximum(.01,rough))**2)
    sky=ease(ray[...,1]); grain=.67+.33*ease(albedo.mean(axis=-1)/.75)
    strength=receiver*grain*(.09*sky+.90*disc)
    tint=(np.asarray(color)*(.97 if dark else 1.0));paint+=strength[...,None]*(tint-paint)
    out=frame[top:445,left:];out[:]=out+(paint-out)*mask[...,None]
    # Reflected rays from a rippled water plane intersect a vertical facade
    # card at the local bank. Flat-water limit is the mirror image about bank.
    Y,X=np.mgrid[417:516,left:w]; bank=np.interp(X,[1130,1190,1250,1320,1375],[423,426,429,440,446]); d=Y-bank
    slope=.026*np.sin(Y*1.73+X*.052)+.016*np.sin(Y*.84-X*.089)
    normal=unit(np.stack([.018*np.sin(Y*1.13+X*.059),np.ones_like(d),slope],axis=-1)); eye=unit(np.stack([np.zeros_like(d),-d/155,-np.ones_like(d)],axis=-1))
    r=eye-2*(eye*normal).sum(axis=-1)[...,None]*normal; t=155/np.maximum(.3,-r[...,2]); sx=X+t*r[...,0]; sy=bank-t*r[...,1]
    local=sample(mask[...,None],sx-left,sy-top)[...,0]*((sx>=left)&(sy>=top)&(sy<445))
    gain=.46*local*ease(d/4)*ease((82-d)/36)*(.56+.44*np.cos(Y*1.29+X*.04)**2)
    water=frame[417:516,left:];water[:]+=gain[...,None]*(sample(paint,sx-left,sy-top)-water)
