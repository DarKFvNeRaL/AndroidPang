"""Rebuild the animation from the supplied character sheet JPEG (optional art tool).
Usage: python tools/hero_atlas.py reference.jpeg  # Pillow, NumPy, SciPy
Cells: two rows (front and rear); idle then sixteen cyclic strides per row.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

ref = Image.open(sys.argv[1]).convert('RGB').resize((1568,1568))

def cut(box):
    im = ref.crop(box)
    label, _ = nd.label(np.array(im).min(2) > 218)
    # Remove large near-white regions while preserving enclosed boot highlights.
    ids = np.flatnonzero(np.bincount(label.ravel()) > 700)
    im.putalpha(Image.fromarray((~np.isin(label,ids[ids!=0])).astype('uint8')*255).filter(ImageFilter.MinFilter(3)))
    return im

front = cut((39,94,455,1132))
back = cut((888,607,1220,1150))
# Isolate the raised glove, replace the diagonal reference staff with the
# upright harpoon used in play. Composite it behind the hand.
mask = ImageDraw.Draw(back)
mask.polygon([(0,0),(332,0),(332,102),(231,102),(219,119),(134,70),(0,62)],fill=(0,0,0,0))
mask.polygon([(255,106),(332,130),(332,180),(254,150),(251,137)],fill=(0,0,0,0))
staff = Image.new('RGBA',back.size); d=ImageDraw.Draw(staff)
d.line([(241,121),(238,12)],fill='#222840',width=9); d.line([(241,120),(238,15)],fill='#a8daee',width=4)
d.polygon([(238,2),(251,29),(239,22),(226,31)],fill='#ff9e36',outline='#25213a',width=3)
d.line([(240,47),(240,66)],fill='#168fc6',width=10);staff.alpha_composite(back);back=staff

CW,CH=148,204

def mount(src,w,split,upper,lower,left):
    a=Image.new('RGBA',(CW,CH)); top=CH-upper-lower-4
    for part,h,y in [(src.crop((0,0,src.width,split)),upper,top),(src.crop((0,split,src.width,src.height)),lower,top+upper)]:
        a.alpha_composite(part.resize((w,h),Image.Resampling.LANCZOS),(left,y))
    return np.array(a)

# Normalize body height (the raised staff extends above the rear silhouette).
front=mount(front,100,552,109,69,18)
back=mount(back,127,332,134,69,12)
y,x=np.indices((CH,CW));atlas=Image.new('RGBA',(17*CW,2*CH))
for row,(a,split,hip,exclude) in enumerate([(front,75,139,42),(back,76,140,0)]):
    leg_area=(y>=hip)&(x>exclude)
    layers=[(~leg_area),leg_area&(x<split),leg_area&(x>=split)]
    for idx in range(17):
        phase=(idx-1)*np.pi/8; moving=idx>0
        frame=Image.new('RGBA',(CW,CH));bob=1.8*np.sin(phase)**2 if moving else 0
        # Render far leg, near leg, then torso. Nonlinear shin sweep bends
        # the knee independently of the thigh instead of translating a boot.
        for layer in [1,2,0]:
            src=a.copy();src[:,:,3]*=layers[layer];t=np.clip((y-hip)/(198-hip),0,1)
            s=(1 if layer==1 else -1)*np.sin(phase) if moving and layer else 0
            lift=max(0,s)*14; sy=y+bob+lift*t
            dx=s*12*np.minimum(2*t,1)-max(0,s)*27*np.maximum(2*t-1,0)+min(0,s)*9*t
            lean=(2*np.clip((hip-y)/110,0,1) if moving else 0)
            coords=[sy,x-dx+lean]; warped=np.stack([nd.map_coordinates(ch,coords,order=1,mode='constant') for ch in src.transpose(2,0,1)],-1)
            if layer==1:warped[:,:,:3]=(warped[:,:,:3]*.82).astype('uint8')
            frame.alpha_composite(Image.fromarray(warped))
        outline=Image.new('RGBA',frame.size,'#211d36');outline.putalpha(frame.getchannel('A').filter(ImageFilter.MaxFilter(5)));outline.alpha_composite(frame)
        atlas.paste(outline,(idx*CW,row*CH))
atlas.save(Path(__file__).resolve().parents[1]/'art/harbor-hero-legacy.webp',lossless=True)
