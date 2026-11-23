"""The hero's linework pass, shared by both title bakers.

Lifted verbatim out of `tools/title_mascot.py` so the girl's portrait gets the
same crease detection and tapered outer stroke as the hero's. Two copies of
this code would drift the moment either character's art changed.
"""
import math

import numpy as np
from PIL import Image, ImageChops, ImageFilter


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
