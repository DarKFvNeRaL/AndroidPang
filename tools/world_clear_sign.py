"""Transparent two-line victory lettering, keyed to the POP ATTACK enamel palette."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFont, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt
root=Path(__file__).resolve().parents[1]/'web/assets'
def line(words,size):
    font=ImageFont.truetype(str(root/'barlow.ttf'),size)
    ink=Image.new('RGBA',(1800,size+44));x=18
    for word,color in words:
        l,t,r,b=font.getbbox(word);w=r-l+40;h=b-t+45
        mask=Image.new('L',(w,h));ImageDraw.Draw(mask).text((15-l,10-t),word,font=font,fill=255)
        dist=distance_transform_edt(np.asarray(mask)>127);dy,dx=np.gradient(np.minimum(dist,4))
        yy=np.arange(h)[:,None]/max(b-t,1);tone=.92+.12*np.cos(yy*4)-.18*(yy>.58)-.10*dy+.06*dx
        face=Image.fromarray(np.uint8(np.clip(np.array(color)*tone[:,:,None]+np.maximum(0,dy)[:,:,None]*64,0,255)));face.putalpha(mask)
        for z in range(9,-1,-1):
            edge=Image.new('RGBA',mask.size,'#0c1524');edge.putalpha(mask.filter(ImageFilter.MaxFilter(7)));ink.alpha_composite(edge,(x-z//2,z))
            side=Image.new('RGBA',mask.size,tuple(c//2 for c in color));side.putalpha(mask);ink.alpha_composite(side,(x-z//2,z))
        ink.alpha_composite(face,(x,0));x+=r-l+size//7
    ink=ink.crop(ink.getbbox());w,h=ink.size
    return ink.transform((w+int(.15*h)+2,h),Image.Transform.AFFINE,(1,.15,-.15*h,0,1,0),Image.Resampling.BICUBIC)
a=line([('CONGRATULATIONS,',(255,194,12))],176);b=line([('YOU CLEARED',(247,67,25)),('THIS WORLD',(27,139,255))],115)
w=max(a.width,b.width)+20;out=Image.new('RGBA',(w,a.height+b.height+20));out.alpha_composite(a,((w-a.width)//2,4));out.alpha_composite(b,((w-b.width)//2,a.height+10));out.save(root/'world-clear.webp',lossless=True)
