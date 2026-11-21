"""Offline planar shadow mip chain; keep all 24 wing phases registered."""
from pathlib import Path
from PIL import Image,ImageFilter
assets=Path(__file__).resolve().parents[1]/'web/assets';source=Image.open(assets/'gull-flight.webp').getchannel('A')
cell=source.width//6
sizes=[96,48,24,12,6];sheet=Image.new('RGBA',(6*sizes[0],4*sum(sizes)));row=0
for level,n in enumerate(sizes):
    for f in range(24):
        x=f%6*cell;y=f//6*cell
        a=source.crop((x,y,x+cell,y+cell)).resize((n,n),Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(.7+.12*level));tile=Image.new('RGBA',(n,n),(41,33,49));tile.putalpha(a);sheet.paste(tile,(f%6*n,row+f//6*n))
    row+=4*n
sheet.save(assets/'gull-shadows.webp',lossless=True)
