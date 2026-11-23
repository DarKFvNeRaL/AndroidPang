"""Bake the girl's title medallion from the same builder the hero uses.

The hero's badge is not one drawing. `tools/title_mascot.py` takes a
*character-only* source on a green backing (`art/title-heroes/marcos-sculpt.png`), inks
it, and composites it into a medallion it draws procedurally: sunburst, convex
metal rim with a real single-bounce reflection pass, beaded ring, winged tabs
and the three-star ribbon.

The girl shipped instead as one flat illustration with her own frame, wings,
sunburst and ribbon already baked in -- a different design in a different
drawing style, on a 900x760 canvas. That is why the two badges did not match
and did not line up.

This script gives the girl the same treatment the hero gets:

  1. key her off a green backing, as the hero's source is keyed
  2. ink her with the hero's own linework pass
  3. composite her into the hero's plate, built by the same shared builder

Because the plate, the reflection pass, the bead positions, the ribbon
geometry, the canvas size and the 840px art scale are literally the same code,
the pair cannot drift apart again. `plate_and_ribbon()` lives in
`tools/title_plate.py` and both bakers import it.

Usage: python3 tools/title_girl.py
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

from title_plate import S, plate_and_ribbon
from title_mascot_ink import ink_character

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'web/assets'
SRC = ROOT / 'art/title-heroes/vera-sculpt.png'

ART = 840              # the hero's art size; the pair must match
PASTE = (112, 35)      # the hero's paste offset


def key_green(path):
    """Key a character off its green backing, exactly as the hero is keyed."""
    src = np.array(Image.open(path).convert('RGB'), dtype=float)
    r, g, b = src.transpose(2, 0, 1)
    spill = g - np.maximum(r, b)
    a = np.clip((98 - spill) / 74, 0, 1)
    # Pull the backing's green out of soft outline pixels without touching
    # yellow trim, which is the one place the two hues meet.
    src[:, :, 1] = np.where(spill > 24, np.minimum(g, np.maximum(r, b) + 8), g)
    art = Image.fromarray(np.dstack((src, a * 255)).astype('uint8'))
    return art.resize((ART, ART), Image.Resampling.LANCZOS)


def main():
    plate, front = plate_and_ribbon()
    art = ink_character(key_green(SRC))

    # Same mask as the hero's: the torso is clipped at the rim while the raised
    # salute hand and the ribbon stay in front of it.
    clip = Image.new('L', (S, S))
    m = ImageDraw.Draw(clip)
    m.rectangle((0, 0, S, 570), fill=255)
    m.ellipse((175, 200, 905, 860), fill=255)
    layer = Image.new('RGBA', (S, S))
    layer.alpha_composite(art, PASTE)
    layer.putalpha(Image.fromarray(
        np.minimum(np.array(layer.getchannel('A')), np.array(clip))))

    # The hero's four-sample silhouette shadow, cast on the plate.
    mask = layer.getchannel('A')
    shadow = Image.new('L', plate.size)
    for dx, dy in [(9, 15), (14, 19), (10, 24), (17, 24)]:
        tap = Image.new('L', plate.size)
        tap.paste(mask, (dx, dy))
        shadow = ImageChops.add(shadow, tap.point(lambda v: v // 4))
    shadow = shadow.filter(ImageFilter.GaussianBlur(5)).point(lambda v: v * .52)

    badge = Image.composite(Image.new('RGBA', plate.size, '#18283a'), plate, shadow)
    badge.putalpha(plate.getchannel('A'))
    badge.alpha_composite(layer)
    badge.alpha_composite(front)

    badge.save(ASSETS / 'title-vera.webp', quality=90)
    badge.save('/tmp/girl-preview.png')
    print(ASSETS / 'title-vera.webp', badge.size)


if __name__ == '__main__':
    main()
