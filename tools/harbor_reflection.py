"""Bake one-bounce water reflection rays into ten 8-phase strips for Canvas2D.
The water is a rippled height field and the current painted harbor is the
surrounding environment. No per-frame ray tracing or GPU extension needed.
"""
from pathlib import Path
from PIL import Image
import numpy as np
root=Path(__file__).resolve().parents[1]/'web/assets'
w,h,frames=320,68,8
v,u=np.mgrid[:h,:w];u=(u+.5)/w;v=(v+.5)/h
atlas=Image.new('RGBA',(w*frames,h*10))
# Mask the headlands and quay: reflections belong to water, never the cliffs.
shore=np.interp(u,[0,.08,.15,.23,.30,.37,.63,.78,.86,.93,1],
                  [.721,.70,.674,.642,.604,.555,.55,.548,.561,.584,.608])
y=.544+.298*v
alpha=(255*np.minimum(np.clip((y-shore)*80,0,1),np.clip((.844-y)*130,0,1))).astype('uint8')
for stage in range(10):
    sky=np.array(Image.open(root/f'harbor-{stage+1:02}.webp').convert('RGB').resize((800,450)))/255
    # Camera rays hit a plane from an eye looking toward the horizon at 54%.
    ix,iy,iz=(u-.5)*1.55,-(.018+v*.44),np.ones_like(u)
    for f in range(frames):
        t=2*np.pi*f/frames; z=1/(.16+v); x=(u-.5)*z
        nx=.033*np.cos(x*22+z*9+t)+.018*np.sin(x*44-z*28-2*t)
        nz=.048*np.cos(z*36+x*5-t)+.025*np.sin(z*64-x*9+t); inv=1/np.sqrt(1+nx**2+nz**2)
        nx,ny,nz=nx*inv,inv,nz*inv; dot=ix*nx+iy*ny+iz*nz
        rx,ry,rz=ix-2*dot*nx,iy-2*dot*ny,iz-2*dot*nz
        sx=np.clip((.5+rx/rz/1.55)*799,0,799).astype(int); sy=np.clip((.54-ry/rz*.86)*449,0,248).astype(int)
        sample=sky[sy,sx];image=Image.fromarray((sample*255).astype('uint8'));image.putalpha(Image.fromarray(alpha));atlas.paste(image,(w*f,h*stage))
atlas.save(root/'water-reflections.webp',quality=81,method=6)
