"""Rebake the two painted review GLBs for the sculpt APK (not the main game).
Requires numpy, scipy, Pillow, xatlas and fast-simplification.
"""
import base64, io, json, struct
from pathlib import Path
import fast_simplification as fs
import numpy as np
import xatlas
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'variants/sculpt/assets'
SIZE = 1024

def load(name):
    data = (ROOT/'concepts/painted-sculpts'/f'{name}.glb').read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20+size]); buf = memoryview(data)[28+size:]
    def view(i):
        v = doc['bufferViews'][i]; k = v.get('byteOffset', 0)
        return buf[k:k+v['byteLength']]
    def acc(i):
        a = doc['accessors'][i]
        return np.frombuffer(view(a['bufferView']), {5125:'<u4',5126:'<f4'}[a['componentType']]).reshape(a['count'], -1)
    p = doc['meshes'][0]['primitives'][0]
    images = [np.asarray(Image.open(io.BytesIO(view(i['bufferView'])))) for i in doc['images'][:2]]
    return acc(p['attributes']['POSITION']), acc(p['indices']).reshape(-1,3), acc(p['attributes']['TEXCOORD_0']), images

def unit(v):return v/np.maximum(1e-12,np.linalg.norm(v,axis=-1,keepdims=True))

def build(name):
    src, faces, st, textures = load(name)
    welded, inv = np.unique(src,axis=0,return_inverse=True)
    v,f = fs.simplify(welded, inv[faces].astype('i'), target_count=6500)
    v=v.astype('f');f=f.astype('i'); tris=v[f]; norm=np.zeros_like(v)
    area=np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0]);
    for ids in f.T:np.add.at(norm,ids,area)
    norm=unit(norm); atlas=xatlas.Atlas();atlas.add_mesh(v,f)
    opts=xatlas.PackOptions();opts.resolution=SIZE;opts.padding=4;atlas.generate(pack_options=opts)
    remap,idx,uv=atlas[0];triuv=uv[idx]*SIZE-.5
    face_id=np.full((SIZE,SIZE),-1,int);point=np.zeros((SIZE,SIZE,3),'f')
    for i,(a,b,c) in enumerate(triuv):
        lo=np.maximum(0,np.ceil(triuv[i].min(0)).astype(int));hi=np.minimum(SIZE-1,np.floor(triuv[i].max(0)).astype(int));x,y=lo;X,Y=hi
        yy,xx=np.ogrid[y:Y+1,x:X+1];dx=xx-a[0];dy=yy-a[1];u=b-a;w=c-a;det=u[0]*w[1]-u[1]*w[0]
        if abs(det)<1e-9:continue
        s=(dx*w[1]-dy*w[0])/det;t=(dy*u[0]-dx*u[1])/det;ok=(s>=0)&(t>=0)&(s+t<=1);face_id[y:Y+1,x:X+1][ok]=i
        point[y:Y+1,x:X+1][ok]=tris[i,0]+s[ok,None]*(tris[i,1]-tris[i,0])+t[ok,None]*(tris[i,2]-tris[i,0])
    # Transfer color and roughness from the original, preferring nearby faces
    # with similar normals at thin or overlapping parts of the sculpt.
    tri=src[faces];cent=tri.mean(1);tree=cKDTree(cent);n=unit(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]));ok=face_id>=0
    output=np.zeros((SIZE,SIZE,4),'uint8');points=point[ok];picked=[];normals=unit(area)[face_id[ok]]
    for k in range(0,len(points),24000):
        p=points[k:k+24000];dist,ix=tree.query(p,k=6);cost=dist+.009*(1-np.sum(normals[k:k+len(p),None]*n[ix],axis=-1));j=ix[np.arange(len(p)),cost.argmin(1)]
        a,b,c=tri[j].transpose(1,0,2);u=b-a;w=c-a;d=p-a;dot=lambda u,v:(u*v).sum(1);uu=dot(u,u);ww=dot(w,w);uw=dot(u,w);du=dot(d,u);dw=dot(d,w);den=np.maximum(uu*ww-uw**2,1e-20);s=(ww*du-uw*dw)/den;t=(uu*dw-uw*du)/den;weight=np.maximum(np.stack([1-s-t,s,t],axis=-1),0);weight/=weight.sum(1,keepdims=True);coords=(st[faces[j]]*weight[:,:,None]).sum(1).clip(0,.99999);cols=[]
        for im in textures:
            ix,iy=(coords*[im.shape[1],im.shape[0]]).astype(int).T;cols.append(im[iy,ix]);
        picked.append(np.column_stack([cols[0],cols[1][:,1]]))
    output[ok]=np.concatenate(picked);near=distance_transform_edt(~ok,return_distances=False,return_indices=True);output=output[tuple(near)]
    slug='hero' if name=='Harbor-Hero' else 'kika';Image.fromarray(output[:,:,:3]).save(OUT/f'{slug}-color.webp',quality=92,method=6);Image.fromarray(output[:,:,3]).resize((256,256),Image.Resampling.LANCZOS).save(OUT/f'{slug}-rough.webp',quality=84)
    # Interleaved, quantized attributes; plain script loads also on file://.
    packed=np.round(np.concatenate([v[remap],norm[remap],uv],axis=1)*32767).astype('<i2');enc=lambda a:base64.b64encode(a.tobytes()).decode('ascii')
    (OUT/f'{slug}-lod.js').write_text(f"SculptLOD.{slug}=['{enc(packed)}','{enc(idx.astype('<u2'))}'];\n")
    print(name,len(idx),'triangles',len(remap),'UV vertices',flush=True)

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    for name in ['Harbor-Hero','Kika']:build(name)
