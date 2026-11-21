"""Build the static review GLB from image-42.png … image-48.png in argv[1] and their 4× versions in argv[2].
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

# Crops from the calibrated images, packed with a six-source-pixel gutter.
# (atlas x,y, width,height, clockwise quarter-turn)
LAYOUT=[(0,0,1209,2097,0),(3133,1789,920,2113,0),(0,3215,2161,750,1),
        (0,2097,2117,1118,1),(2161,1789,972,2200,0),(1209,1035,2295,754,1),(1209,0,2232,1035,1)]
ATLAS_SIZE=4096

def mask_of(im):
    rgb=np.asarray(im,dtype='i2');r,g,b=rgb.transpose(2,0,1)
    # The neutral studio sweep vignettes in luminance but not chroma.
    mask=(np.abs(g-r-17)+np.abs(b-g-7)>10)|(r<115)
    mask=nd.binary_closing(mask,iterations=1); labels,n=nd.label(mask)
    mask=labels==np.bincount(labels.ravel())[1:].argmax()+1
    holes,count=nd.label(~mask)
    # Near-neutral eye whites and highlights are paint, not studio sweep.
    sizes=np.bincount(holes.ravel());mask |= (~mask)&(sizes[holes]<im.width*im.height*.00016)
    return mask

def source(im, enhanced, slot):
    w,h=im.size; assert enhanced.size==(4*w,4*h)
    # Twice-native contours for reconstruction. Distances remain in the
    # calibration's original pixel units so carve tolerances do not grow.
    mask=mask_of(enhanced.resize((2*w,2*h),Image.Resampling.LANCZOS))
    field=(.5*(nd.distance_transform_edt(mask)-nd.distance_transform_edt(~mask))).astype('f')
    y,x=np.nonzero(mask_of(im)); l,t=x.min()-6,y.min()-6; r,b=x.max()+7,y.max()+7
    patch=enhanced.crop((4*l,4*t,4*r,4*b)); inner=mask_of(patch)
    # Exclude the antialiased studio-background fringe. Its colours must
    # never be extruded into the wing of a hair spike or a shaded seam.
    depth=nd.distance_transform_edt(inner)
    col=np.asarray(patch,dtype='i2'); rr,gg,bb=col.transpose(2,0,1)
    chroma=np.abs(gg-rr-17)+np.abs(bb-gg-7)
    seeds=(depth>13)|((depth>4)&((chroma>130)|(rr<44)))
    ij=nd.distance_transform_edt(~seeds,return_distances=False,return_indices=True)
    # Extrude foreground colours beyond UV island edges to protect mipmaps.
    extended=np.asarray(patch)[tuple(ij)]
    soft=nd.gaussian_filter(extended,(4.,4.,0));a=np.clip((depth-2)/8,0,1)[:,:,None]
    patch=Image.fromarray(np.uint8(soft*(1-a)+np.asarray(patch)*a)); ax,ay,aw,ah,rot=slot
    if rot:patch=patch.transpose(Image.Transpose.ROTATE_270)
    def uv(p):
        x,y=((p+.5-[l,t])/[r-l,b-t]).T
        q=np.stack([1-y,x] if rot else [x,y],axis=1)
        return ([ax,ay]+q*[aw,ah])/ATLAS_SIZE
    return field,patch.resize((aw,ah),Image.Resampling.LANCZOS),uv

def unit(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-10)

def build(folder, enhanced):
    cams=[camera(c) for c in CAM]
    src=[source(Image.open(folder/f'image-{i}.png').convert('RGB'), Image.open(enhanced/f'image-{i}.png').convert('RGB'),LAYOUT[i-42]) for i in range(42,49)]
    step=.0032; origin=np.array([-.54,-1.09,-.40]); dims=(376,660,250)
    sdf=np.empty(dims,dtype='f'); xx,zz=np.indices((dims[0],dims[2]))
    for j in range(dims[1]):
        pts=np.stack([xx,np.full_like(xx,j),zz],axis=-1)*step+origin
        ds=[]
        for (project,_),(field,_,_) in zip(cams,src):
            uv,z=project(pts); ds.append(nd.map_coordinates(field,(2*uv+.5).transpose(2,0,1)[::-1],order=1,cval=-99))
        # Keep the lead silhouette crisp while allowing small registration
        # errors in the thinner, oblique views.
        front=ds[0]+.7
        ds=np.sort(ds,axis=0)
        sdf[:,j,:]=np.minimum.reduce([ds[0]+9,ds[1]+4,ds[2]+1,ds[3]+.4,front])
    nd.gaussian_filter(sdf,.95,output=sdf);v,f,_,_=marching_cubes(sdf,0,allow_degenerate=False)
    v,f=fast_simplification.simplify(np.ascontiguousarray(v,dtype='d'),np.ascontiguousarray(f,dtype='i'),target_count=132000)
    v=v*step+origin; f=f[:,::-1].copy(); tri=v[f]; mid=tri.mean(axis=1)
    normal=unit(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]));vn=np.zeros_like(v)
    for i in range(3):np.add.at(vn,f[:,i],normal)
    vn=unit(vn)
    # Opposing faces can cancel at a needle-thin hull tip. glTF requires
    # unit normals even for an unlit material, so use an incident face.
    invalid=np.linalg.norm(vn,axis=1)<.5
    for ids,norm in zip(f[invalid[f].any(axis=1)],normal[invalid[f].any(axis=1)]):
        if np.linalg.norm(norm)>.5:vn[ids[invalid[ids]]]=norm
    vn[np.linalg.norm(vn,axis=1)<.5]=[0,1,0]
    # Fine folds and voxel facets should not each pick a different camera.
    # A smoothed normal field is used for texture selection only.
    edges=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);a,b=edges.T
    neighbors=coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(len(v),len(v))).tocsr()
    smooth=vn.copy()
    for _ in range(24):smooth=unit(neighbors@smooth+3*vn)
    surface=unit(smooth[f].mean(axis=1));scores=[];uvs=[];atlas=Image.new('RGB',(ATLAS_SIZE,ATLAS_SIZE));samples=v[np.unique(f)];samples=np.vstack((samples,mid,*[(tri[:,i]+tri[:,(i+1)%3])*.5 for i in range(3)]))
    for k,((proj,eye),(field,im,map_uv)) in enumerate(zip(cams,src)):
        uv,z=proj(samples); xi,yi=np.round(uv).astype(int).T;h,w=np.array(field.shape)//2
        depth=np.full((h,w),-100.,dtype='f');np.maximum.at(depth,(yi.clip(0,h-1),xi.clip(0,w-1)),z)
        depth=nd.maximum_filter(depth,size=3);uv,z=proj(mid);coords=uv.T[::-1]
        hidden=np.maximum(0,nd.map_coordinates(depth,coords,order=0)-z-.043)
        angle=(surface*unit(eye-mid)).sum(axis=1);edge=nd.map_coordinates(field,2*coords+.5,order=1,cval=-10.)
        score=angle-9*np.minimum(hidden,1)-.12*np.maximum(2-edge,0)
        # Keep both eyes, eyebrows and smile from the same frontal portrait.
        if k==0:score+=(1.1+.38*(mid[:,1]>.48))*(surface@unit(eye)>-.16)+.1
        if k==0:
            score+=1.65*(mid[:,1]>.37)*(surface@unit(eye)>-.22)*(hidden<.018)*(edge>1)
        if k==4:score+=.60*(surface@unit(eye)>.15)
        scores.append(score);atlas.paste(im,LAYOUT[k][:2]);uvs.append(map_uv(proj(v)[0]))
    scores=np.array(scores).T;labels=scores.argmax(axis=1)
    # Potts-style smoothing makes projection changes follow surfaces instead
    # of alternating between photographs on a triangulated cheek or sleeve.
    edges=np.sort(np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),axis=1);order=np.lexsort(edges.T[::-1]);pairs=np.flatnonzero((edges[order][:-1]==edges[order][1:]).all(axis=1));a=order[pairs]%len(f);b=order[pairs+1]%len(f)
    adj=coo_matrix((np.ones(2*len(a)),(np.r_[a,b],np.r_[b,a])),shape=(len(f),len(f))).tocsr()
    for _ in range(7):labels=(scores+.13*(adj@np.eye(7)[labels])).argmax(axis=1)
    keys,idx=np.unique(f*7+labels[:,None],return_inverse=True);idx=idx.reshape(-1);vi=keys//7;uv=np.array(uvs)[keys%7,vi]
    pos=v[vi].astype('<f');nor=vn[vi].astype('<f');uv=uv.astype('<f');idx=idx.astype('<H' if len(vi)<65536 else '<I');png=io.BytesIO();atlas.save(png,format='PNG',compress_level=6)
    gltf={'asset':{'version':'2.0','generator':'Harbor photo hull study'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':'Hero • standing pose'}],'meshes':[{'primitives':[{'attributes':{'POSITION':0,'NORMAL':1,'TEXCOORD_0':2},'indices':3,'material':0}]}],'extensionsUsed':['KHR_materials_unlit'],'materials':[{'doubleSided':True,'extensions':{'KHR_materials_unlit':{}},'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1}}],'textures':[{'source':0}],'images':[{'bufferView':4,'mimeType':'image/png'}],'bufferViews':[],'accessors':[]}
    buf=bytearray()
    for i,data in enumerate([pos,nor,uv,idx,png.getvalue()]):
        raw=data if i==4 else data.tobytes();gltf['bufferViews'].append({'buffer':0,'byteOffset':len(buf),'byteLength':len(raw)});buf.extend(raw);buf.extend(b'\0'*(-len(buf)%4))
        if i<4:
            gltf['bufferViews'][i]['target']=34963 if i==3 else 34962
            acc={'bufferView':i,'componentType':5126 if i<3 else (5123 if idx.itemsize==2 else 5125),'count':len(data),'type':['VEC3','VEC3','VEC2','SCALAR'][i]};gltf['accessors'].append(acc)
            if i==0:acc.update(min=pos.min(axis=0).tolist(),max=pos.max(axis=0).tolist())
    gltf['buffers']=[{'byteLength':len(buf)}];js=json.dumps(gltf,separators=(',',':')).encode();js+=b' '*(-len(js)%4);pack=struct.pack
    (OUT/'hero-study.glb').write_bytes(pack('<4sII',b'glTF',2,28+len(js)+len(buf))+pack('<I4s',len(js),b'JSON')+js+pack('<I4s',len(buf),b'BIN\0')+buf)
    print(len(f),'triangles;',len(vi),'UV vertices;',pos.min(0),pos.max(0))
if __name__=='__main__':build(*map(Path,sys.argv[1:]))
