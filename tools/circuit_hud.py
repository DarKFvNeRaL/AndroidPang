"""Bake the original seven-segment HUD digits and tileable metal grain (fontTools, Pillow)."""
from pathlib import Path
from random import Random
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from PIL import Image

assets = Path(__file__).resolve().parents[1] / 'web/assets'
font = FontBuilder(1000, isTTF=True)
order = ['.notdef'] + ['d'+str(i) for i in range(10)]
font.setupGlyphOrder(order)
font.setupCharacterMap({48+i: name for i, name in enumerate(order[1:])})

# The bevels leave real air gaps between segments even at handset scale.
def horizontal(y):
    return [(64,y),(111,y+45),(396,y+45),(439,y),(392,y-45),(111,y-45)]

def vertical(x,y):
    return [(x,y+168),(x+43,y+124),(x+43,y-123),(x,y-169),(x-41,y-125),(x-41,y+126)]

bars=dict(a=horizontal(815), b=vertical(438,619), c=vertical(438,225),
          d=horizontal(27), e=vertical(64,225), f=vertical(64,619), g=horizontal(421))
glyphs={'.notdef':TTGlyphPen(None).glyph()}
for i, lit in enumerate(['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']):
    pen=TTGlyphPen(None)
    for seg in lit:
        for n,(x,y) in enumerate(bars[seg]):
            point=(x+round(y*.072),y+24)
            (pen.lineTo if n else pen.moveTo)(point)
        pen.closePath()
    glyphs['d'+str(i)]=pen.glyph()
font.setupGlyf(glyphs)
font.setupHorizontalMetrics({name:(596,getattr(glyph,'xMin',0)) for name,glyph in glyphs.items()})
font.setupHorizontalHeader(ascent=936,descent=-64)
font.setupNameTable({'familyName':'Quay Circuit','styleName':'Regular','psName':'QuayCircuit-Regular','uniqueFontIdentifier':'QuayCircuit-1','fullName':'Quay Circuit Regular'})
font.setupOS2(sTypoAscender=936,sTypoDescender=-64,usWinAscent=936,usWinDescent=64)
font.setupPost();font.font.recalcTimestamp=False;font.font['head'].created=font.font['head'].modified=3800000000
font.save(assets/'quay-circuit.ttf')

rng=Random(1985);im=Image.new('RGBA',(128,64));pixels=[]
for y in range(im.height):
    grain=rng.uniform(-3,3)
    for x in range(im.width):
        n=grain+rng.gauss(0,3);v=255 if n>0 else 0
        pixels.append((v,v,v,min(36,round(abs(n)*3))))
im.putdata(pixels);im.save(assets/'circuit-metal.webp',lossless=True)
