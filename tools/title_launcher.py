"""Pose the gameplay launcher's own color polygons on the title portrait."""
import json
import subprocess
import numpy as np
from PIL import Image, ImageDraw


def sling_launcher(hero, root):
    # Evaluate only the local mesh factory (no DOM, canvas, worker or gameplay).
    source = (root / 'web/hero3d.js').read_text()
    start = source.index('const heroModel=')
    end = source.index('})();', start) + len('})();')
    export = 'console.log(JSON.stringify(heroModel.polys.filter(f=>f.b===heroModel.grip)))'
    faces = json.loads(subprocess.check_output(['node', '-'], input=source[start:end]+export, text=True))
    assert faces, 'Missing grip mesh'

    # Portrait-space matte removes the bag; keep the shoulder sling where it
    # meets the receiver. All coordinates below use the 512px reference grid.
    scale = hero.width / 512
    def pts(seq): return [(round(x*scale),round(y*scale)) for x,y in seq]
    alpha = hero.getchannel('A')
    ImageDraw.Draw(alpha).polygon(pts([(300,411),(512,404),(512,512),(288,512),
                                      (280,473),(275,442)]), fill=0)
    hero.putalpha(alpha)
    # Orthographic view from the drum side. Render in a depth buffer rather
    # than painting over hidden facets at the reel/barrel junction.
    yaw, lean, pitch = np.radians([68, 26, 9]); c,s=np.cos,np.sin
    depth = np.full((hero.height,hero.width), -np.inf)
    pixels = np.zeros((hero.height,hero.width,4),np.uint8)
    for face in faces:
        x,y,z = np.array(face['vertices']).T
        u, v = x*c(yaw)+z*s(yaw), -x*s(yaw)+z*c(yaw)
        h, z = y*c(pitch)-v*s(pitch), y*s(pitch)+v*c(pitch)
        u, h = u*c(lean)+h*s(lean), h*c(lean)-u*s(lean)
        n = np.cross([u[1]-u[0],h[1]-h[0],z[1]-z[0]], [u[2]-u[0],h[2]-h[0],z[2]-z[0]])
        n *= (1 if n[2]>=0 else -1) / max(np.linalg.norm(n),1e-6)
        rgb = np.clip(np.array(face['color'])*(.69+.53*max(0,n@[-.48,.61,.63]))
                      + 48*max(0,n@[-.25,.36,.899])**14,0,255)
        px,py=(297+7.6*u)*scale,(408-7.6*h)*scale
        for j in range(1,len(x)-1):
            ix=[0,j,j+1]; xx,yy,zz=px[ix],py[ix],z[ix]
            left,top=np.maximum(0,np.floor([min(xx),min(yy)]).astype(int))
            right,bottom=np.minimum(hero.size,np.ceil([max(xx),max(yy)]).astype(int)+1)
            if right<=left or bottom<=top: continue
            a,b=xx[1:]-xx[0]; d,e=yy[1:]-yy[0]; det=a*e-b*d
            if abs(det)<1e-8: continue
            gy,gx=np.ogrid[top:bottom,left:right]; dx,dy=gx+.5-xx[0],gy+.5-yy[0]
            p,q=(dx*e-dy*b)/det,(dy*a-dx*d)/det
            tz=zz[0]+p*(zz[1]-zz[0])+q*(zz[2]-zz[0]); region=np.s_[top:bottom,left:right]
            hit=(p>=0)&(q>=0)&(p+q<=1)&(tz>depth[region]); depth[region][hit]=tz[hit]
            pixels[region][hit]=[*rgb,255]
    hero.alpha_composite(Image.fromarray(pixels))
    return hero
