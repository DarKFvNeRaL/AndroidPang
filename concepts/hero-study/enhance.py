"""Prepare 4× texture sources (OFFLINE only): python enhance.py <png-dir> <weights-prefix> <out-dir>.
Use the paired realesr-animevideov3-x4 .param/.bin files with the ncnn Python wheel.
"""
import sys
from pathlib import Path
import ncnn
import numpy as np
from PIL import Image


def enhance(folder, prefix, out):
    net = ncnn.Net()
    net.opt.num_threads = 2
    if net.load_param(str(prefix)+'.param') or net.load_model(str(prefix)+'.bin'):
        raise ValueError('Could not load 4x network')
    out.mkdir(parents=True, exist_ok=True)
    for i in range(42,49):
        path=folder/f'image-{i}.png'; im=Image.open(path).convert('RGB'); w,h=im.size
        rgb=np.asarray(im,dtype='f')/255; result=Image.new('RGB',(4*w,4*h))
        for y in range(0,h,160):
            for x in range(0,w,160):
                # Halo wider than the convolution stack's receptive radius.
                l,t=max(0,x-20),max(0,y-20); r,b=min(w,x+160),min(h,y+160)
                tile=np.ascontiguousarray(rgb[t:min(h,b+20),l:min(w,r+20)].transpose(2,0,1))
                with net.create_extractor() as ex:
                    ex.input('data',ncnn.Mat(tile)); ret,mat=ex.extract('output');assert ret==0
                    a=np.array(mat).transpose(1,2,0)
                    core=a[4*(y-t):4*(b-t),4*(x-l):4*(r-l)]
                    result.paste(Image.fromarray(np.uint8(np.clip(core*255+.5,0,255))),(4*x,4*y))
        # Preserve the original painted shading rather than forcing every patch
        # through an aggressive line-art treatment.
        result=Image.blend(im.resize(result.size,Image.Resampling.LANCZOS),result,.87)
        result.save(out/path.name);print('enhanced',i,flush=True)

if __name__=='__main__': enhance(*map(Path,sys.argv[1:]))
