"""Build the static review GLB from image-42.png … image-48.png in argv[1].
Offline dependencies: numpy, scipy, pillow, scikit-image, fast-simplification.
This does not modify game assets or the Android package.
"""
import io, json, struct, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from skimage.measure import marching_cubes
import fast_simplification
from PIL import Image

OUT = Path(__file__).resolve().parent
# Perspective turntable calibration from shared landmarks refined with feature
# matches. Parameters: yaw, pitch, log pixel scale, projected origin, roll.
CAM = [[0.002521, 0.197226, 5.529406, 142.995533, 258.367808, 0.006419, 3.632747],
       [0.608525, 0.168245, 5.473825, 147.77962, 257.723188, -0.012082, 4.313844],
       [1.58657, 0.158048, 5.501528, 185.993852, 266.301193, -0.00127, 3.322557],
       [2.634565, 0.165915, 5.532978, 218.587021, 286.925826, -0.02381, 2.289098],
       [3.737376, 0.04926, 5.578391, 196.097227, 330.302304, 0.025741, 3.745734],
       [4.541533, 0.129826, 5.580035, 150.967053, 295.201675, -0.005807, 2.895478],
       [5.573673, 0.200951, 5.542295, 169.371451, 341.72878, -0.025302, 3.367838]]

def camera(cam):
    a,e,l,x,y,r,dist=cam
    u=np.array([np.cos(a),0,-np.sin(a)]); w=np.array([np.sin(a),0,np.cos(a)])
    v=np.array([0,1,0]); n=w*np.cos(e)+v*np.sin(e); v=v*np.cos(e)-w*np.sin(e)
    u,v=u*np.cos(r)-v*np.sin(r), u*np.sin(r)+v*np.cos(r)
    def project(p):
        z=p@n; scale=np.exp(l)/(1-z/dist)
        return np.stack([x+scale*(p@u), y-scale*(p@v)],axis=-1),z
    return project,n*dist

def source(im):
    rgb=np.asarray(im).astype(float);r,g,b=rgb.transpose(2,0,1)
    # The neutral studio sweep vignettes in luminance but not chroma.
    mask=(np.abs(g-r-17)+np.abs(b-g-7)>10)|(r<115)
    mask=nd.binary_closing(mask,iterations=1); labels,n=nd.label(mask)
    mask=labels==np.bincount(labels.ravel())[1:].argmax()+1
    sdf=nd.distance_transform_edt(mask)-nd.distance_transform_edt(~mask)
    # Bleed edge colours beyond the silhouette to prevent grey sampling seams.
    ij=nd.distance_transform_edt(~(sdf>2),return_distances=False,return_indices=True)
    return sdf.astype('f'),Image.fromarray(np.uint8(rgb[tuple(ij)]))

def unit(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-10)

def build(folder):
    cams=[camera(c) for c in CAM]
    src=[source(Image.open(folder/f'image-{i}.png').convert('RGB')) for i in range(42,49)]
    step=.007; origin=np.array([-.79,-1.27,-.79]); dims=(232,345,231)
    sdf=np.empty(dims,dtype='f'); xx,zz=np.indices((dims[0],dims[2]))
    for j in range(dims[1]):
        pts=np.stack([xx,np.full_like(xx,j),zz],axis=-1)*step+origin
        ds=[]
        for (project,_),(field,im) in zip(cams,src):
            uv,z=project(pts); ds.append(nd.map_coordinates(field,uv.transpose(2,0,1)[::-1],order=1,cval=-99))
        # Keep the lead silhouette crisp while allowing small registration
        # errors in the thinner, oblique views.
        front=ds[0]+.7
        ds=np.sort(ds,axis=0)
        sdf[:,j,:]=np.minimum.reduce([ds[0]+9,ds[1]+4,ds[2]+1,ds[3]+.4,front])
    sdf=nd.gaussian_filter(sdf,.65);v,f,_,_=marching_cubes(sdf,0,allow_degenerate=False)
    v,f=fast_simplification.simplify(np.ascontiguousarray(v,dtype='d'),np.ascontiguousarray(f,dtype='i'),target_count=34000)
    v=v*step+origin; f=f[:,::-1].copy(); tri=v[f]; mid=tri.mean(axis=1)
    normal=unit(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]));vn=np.zeros_like(v)
    for i in range(3):np.add.at(vn,f[:,i],normal)
    vn=unit(vn)
    # Fine folds and voxel facets should not each pick a different camera.
    # A smoothed normal field is used for texture selection only.
    edges=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);a,b=edges.T
    neighbors=coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(len(v),len(v))).tocsr()
    smooth=vn.copy()
    for _ in range(10):smooth=unit(neighbors@smooth+3*vn)
    surface=unit(smooth[f].mean(axis=1));scores=[];uvs=[];atlas=Image.new('RGB',(4*456,2*656));samples=v[np.unique(f)];samples=np.vstack((samples,mid,*[(tri[:,i]+tri[:,(i+1)%3])*.5 for i in range(3)]))
    for k,((proj,eye),(field,im)) in enumerate(zip(cams,src)):
        uv,z=proj(samples); xi,yi=np.round(uv).astype(int).T;h,w=field.shape
        depth=np.full((h,w),-100.,dtype='f');np.maximum.at(depth,(yi.clip(0,h-1),xi.clip(0,w-1)),z)
        depth=nd.maximum_filter(depth,size=7);uv,z=proj(mid);coords=uv.T[::-1]
        hidden=np.maximum(0,nd.map_coordinates(depth,coords,order=0)-z-.043)
        angle=(surface*unit(eye-mid)).sum(axis=1);edge=nd.map_coordinates(field,coords,order=1,cval=-10.)
        score=angle-9*np.minimum(hidden,1)-.12*np.maximum(2-edge,0)
        # Keep both eyes, eyebrows and smile from the same frontal portrait.
        if k==0:score+=(.63+.36*(mid[:,1]>.49))*(surface@unit(eye)>-.05)+.1
        if k==4:score+=.60*(surface@unit(eye)>.15)
        scores.append(score);offset=np.array([k%4*456,k//4*656]);atlas.paste(im,tuple(offset));uvs.append((proj(v)[0]+offset+.5)/atlas.size)
    scores=np.array(scores).T;labels=scores.argmax(axis=1)
    # Potts-style smoothing makes projection changes follow surfaces instead
    # of alternating between photographs on a triangulated cheek or sleeve.
    edges=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1);order=np.lexsort(edges.T[::-1]);pairs=np.flatnonzero((edges[order][:-1]==edges[order][1:]).all(axis=1));a=order[pairs]%len(f);b=order[pairs+1]%len(f)
    adj=coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(len(f),len(f))).tocsr()
    for _ in range(7):labels=(scores+.13*(adj@np.eye(7)[labels])).argmax(axis=1)
    keys,idx=np.unique(f*7+labels[:,None],return_inverse=True);idx=idx.reshape(-1);vi=keys//7;uv=np.array(uvs)[keys%7,vi]
    pos=v[vi].astype('<f');nor=vn[vi].astype('<f');uv=uv.astype('<f');idx=idx.astype('<H' if len(vi)<65536 else '<I');jpg=io.BytesIO();atlas.save(jpg,format='JPEG',quality=94,subsampling=0,optimize=True)
    gltf={'asset':{'version':'2.0','generator':'Harbor photo hull study'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':'Hero • standing pose'}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'TEXCOORD_0':2},'indices':3,'material':0}]}],'extensionsUsed':['KHR_materials_unlit'],'materials':[{'doubleSided':True,'extensions':{'KHR_materials_unlit':{}},'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1}}],'textures':[{'source':0}],'images':[{'bufferView':4,'mimeType':'image/jpeg'}],'bufferViews':[],'accessors':[]}
    buf=bytearray()
    for i,data in enumerate([pos,nor,uv,idx,jpg.getvalue()]):
        raw=data if i==4 else data.tobytes();gltf['bufferViews'].append({'buffer':0,'byteOffset':len(buf),'byteLength':len(raw)});buf.extend(raw);buf.extend(b'\0'*(-len(buf)%4))
        if i<4:
            acc={'bufferView':i,'componentType':5126 if i<3 else (5123 if idx.itemsize==2 else 5125),'count':len(data),'type':['VEC3','VEC3','VEC2','SCALAR'][i]};gltf['accessors'].append(acc)
            if i==0:acc.update(min=pos.min(axis=0).tolist(),max=pos.max(axis=0).tolist())
    gltf['buffers']=[{'byteLength':len(buf)}];js=json.dumps(gltf,separators=(',',':')).encode();js+=b' '*(-len(js)%4);pack=struct.pack
    (OUT/'hero-study.glb').write_bytes(pack('<4sII',b'glTF',2,28+len(js)+len(buf))+pack('<I4s',len(js),b'JSON')+js+pack('<I4s',len(buf),b'BIN\0')+buf)
    print(len(f),'triangles;',len(vi),'UV vertices;',pos.min(0),pos.max(0))
if __name__=='__main__':build(Path(sys.argv[1]))
