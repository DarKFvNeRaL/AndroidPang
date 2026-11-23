"""Bake the harbor hero's looping title-card salute. PIL + numpy, no runtime rig."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
import math
from title_launcher import sling_launcher
ROOT=Path(__file__).resolve().parents[1]; assets=ROOT/'web/assets'
src=np.array(Image.open(ROOT/'art/title-heroes/marcos-sculpt.png').convert('RGB'),dtype=float)
# Unmix the green backing at soft outline pixels without changing yellow trim.
r,g,b=src.transpose(2,0,1); spill=g-np.maximum(r,b); a=np.clip((98-spill)/74,0,1)
src[:,:,1]=np.where(spill>24,np.minimum(g,np.maximum(r,b)+8),g)
hero=Image.fromarray(np.dstack((src,a*255)).astype('uint8')).resize((840,840),Image.Resampling.LANCZOS)
def ink_character(portrait):
 # Work in portrait space so linework follows the salute mesh without flicker.
 # On the dark side of a material boundary, the broad luminance average is
 # lighter than the narrow one. Ink that side only; leave lit planes alone.
 gray=portrait.convert('L')
 def luma(radius):
  return np.asarray(gray.filter(ImageFilter.GaussianBlur(radius)),dtype=float)
 crease=np.clip((luma(4.0)-luma(.95)-3)/17,0,1)
 ink=Image.new('RGBA',portrait.size,'#211a2a')
 lines=Image.fromarray(np.uint8(205*crease)).filter(ImageFilter.MaxFilter(3))
 fill=Image.composite(ink,portrait,lines)
 alpha=portrait.getchannel('A');fill.putalpha(alpha)
 # A tapered outer stroke, heavier on the shadow side. Rotating a square
 # max-filter kernel would blunt the hair tips; use a small round brush.
 outline=Image.new('L',portrait.size)
 for angle in np.linspace(0,math.tau,24,endpoint=False):
  dx=round(1+5*math.cos(angle));dy=round(1+5*math.sin(angle))
  tap=Image.new('L',portrait.size);tap.paste(alpha,(dx,dy))
  outline=ImageChops.lighter(outline,tap)
 ink.putalpha(outline.filter(ImageFilter.GaussianBlur(.5)))
 ink.alpha_composite(fill)
 return ink

hero=ink_character(sling_launcher(hero, ROOT))
S=1080;plate=Image.new('RGBA',(S,S));d=ImageDraw.Draw(plate)
for flip in (False,True):
 def pts(p):return [(S-x if flip else x,y) for x,y in p]
 for k in range(3):
  y=440+k*80;inset=k*35;d.polygon(pts([(32+inset,y-90),(307,y+5),(316,y+156),(115+inset,y+52)]),fill='#253044',outline='#172030',width=8)
  d.polygon(pts([(48+inset,y-69),(303,y+16),(299,y+118),(127+inset,y+39)]),fill=['#fff2cb','#f7dc9d','#e7bb70'][k]);d.line(pts([(55+inset,y-63),(287,y+20)]),fill='white',width=8)
for rad,col in [(409,'#252d46'),(396,'#aa681d'),(384,'#ffdc82'),(370,'#fff1be'),(361,'#bf822e'),(351,'#14516e')]:d.ellipse((540-rad,546-rad,540+rad,546+rad),fill=col)
# Sunburst medallion behind the character.
for k in range(16):
 angle=2*math.pi*k/16;d.pieslice((192,198,888,894),math.degrees(angle),math.degrees(angle)+9,fill='#276b83')
for k in range(24):
 angle=math.tau*k/24;x=540+379*math.cos(angle);y=546+379*math.sin(angle);d.ellipse((x-5,y-5,x+5,y+5),fill='#a96f25')
# Orthographic ray intersections with the convex face of the metal rim.
# Reflect the eye ray about that normal, then trace it to two finite studio
# reflector cards on the z=1 plane. This is an offline single-bounce pass.
y,x=np.ogrid[-546:S-546,-540:S-540]; radius=np.hypot(x,y)
ring=(radius>352)&(radius<399)
yy,xx=np.nonzero(ring); r=radius[ring]; slope=(r-375.5)/24
nx=slope*(xx-540)/r; ny=slope*(yy-546)/r; nz=np.sqrt(1-slope*slope)
rz=2*nz*nz-1; valid=rz>.03
travel=np.where(valid,1/np.maximum(.03,rz),0)
hx=(xx-540)/S+travel*2*nz*nx; hy=(yy-546)/S+travel*2*nz*ny
card=valid*(np.exp(-((hx+.9)/.65)**4-((hy+.9)/.38)**4)+.7*np.exp(-((hx-.9)/.25)**4-((hy-.35)/1.1)**4))
light=np.maximum(0,-.48*nx-.64*ny+.60*nz)
metal=np.array(plate);metal[yy,xx,:3]=np.clip(metal[yy,xx,:3]*(.64+.44*light[:,None])+card[:,None]*[105,91,67],0,255)
plate=Image.fromarray(metal)
front=Image.new('RGBA',(S,S));ribbon=ImageDraw.Draw(front)
ribbon.polygon([(182,789),(340,805),(740,805),(898,789),(870,851),(910,895),(720,912),(360,912),(170,895),(210,852)],fill='#922e42',outline='#432739',width=9)
ribbon.polygon([(253,744),(405,770),(675,770),(827,744),(810,851),(680,881),(400,881),(270,851)],fill='#d83c44',outline='#4c283b',width=9)
ribbon.line([(270,758),(406,783),(674,783),(810,758)],fill='#ffbd70',width=7)
def star(draw,x,y,r,col):
 draw.polygon([(x+math.sin(i*math.pi/5)*(r if i%2==0 else r*.42),y-math.cos(i*math.pi/5)*(r if i%2==0 else r*.42)) for i in range(10)],fill=col)
for x,y,r in [(448,821,16),(540,825,27),(632,821,16)]:star(ribbon,x,y,r,'#ffe6a2')
clip=Image.new('L',(S,S));m=ImageDraw.Draw(clip);m.rectangle((0,0,S,570),fill=255);m.ellipse((175,200,905,860),fill=255)
frames=[]
for i in range(64):
 t=math.tau*i/64; bob=6*math.sin(t);turn=.14*math.sin(t)*(.65+.35*math.cos(t));mesh=[]
 def inverse(x,y):
  u,v=x/840,y/840
  hand=np.clip((u-.51)/.20,0,1)*np.clip((.65-v)/.26,0,1)
  dx=(y-395)*turn*hand;dy=-(x-510)*turn*hand
  head=np.exp(-((u-.42)/.27)**4-((v-.25)/.29)**4)
  return (x+dx+3*head*math.sin(t),y+dy-bob*head)
 for y in range(0,840,40):
  for x in range(0,840,40):mesh.append(((x,y,x+40,y+40),tuple(k for u,v in [(x,y),(x,y+40),(x+40,y+40),(x+40,y)] for k in inverse(u,v))))
 pose=hero.transform(hero.size,Image.Transform.MESH,mesh,Image.Resampling.BICUBIC);layer=Image.new('RGBA',(S,S));layer.alpha_composite(pose,(112,round(35+bob)));layer.putalpha(Image.fromarray(np.minimum(np.array(layer.getchannel('A')),np.array(clip))))
 # Trace from the badge plane toward samples on the upper-left area light.
 # At the raised portrait plane each parallel ray tests its posed alpha mask.
 # Clip shadow to the receiving surface: no grey halo on the transparent GIF.
 mask=layer.getchannel('A'); shadow=Image.new('L',plate.size)
 for dx,dy in [(9,15),(14,19),(10,24),(17,24)]:
  tap=Image.new('L',plate.size);tap.paste(mask,(dx,dy))
  shadow=ImageChops.add(shadow,tap.point(lambda v:v//4))
 shadow=shadow.filter(ImageFilter.GaussianBlur(5)).point(lambda v:v*.52)
 badge=Image.composite(Image.new('RGBA',plate.size,'#18283a'),plate,shadow)
 badge.putalpha(plate.getchannel('A'));badge.alpha_composite(layer);badge.alpha_composite(front);spark=ImageDraw.Draw(badge)
 for j,(sx,sy) in enumerate([(232,323),(878,430),(718,855)]):
  radius=round(17*max(0,math.cos(t+j*2))**5)
  if radius>1:spark.polygon([(sx,sy-radius),(sx+3,sy-3),(sx+radius,sy),(sx+3,sy+3),(sx,sy+radius),(sx-3,sy+3),(sx-radius,sy),(sx-3,sy-3)],fill='#fff6d7')
 frames.append(badge)
# Transparent Full HD canvas for the downloadable GIF. A cropped WebP uses
# identical HD frames in the menu, without decoding acres of transparent GIF.
frames[0].save(assets/'title-marcos-still.webp',quality=90)
frames[0].save(assets/'title-marcos-wave.webp',save_all=True,append_images=frames[1:],quality=84,duration=40,loop=0,method=4)
pal=frames[0].convert('RGB').quantize(colors=255);gif=[]
for im in frames:
 q=im.convert('RGB').quantize(palette=pal,dither=Image.Dither.NONE);card=Image.new('P',(1920,1080),255);card.putpalette(pal.getpalette()+[0,0,0]);card.paste(q,(420,0),im.getchannel('A').point(lambda a:255 if a>127 else 0));gif.append(card)
gif[0].save(ROOT/'Pop-Panic-title-marcos.gif',save_all=True,append_images=gif[1:],transparency=255,disposal=2,optimize=False,duration=40,loop=0)
