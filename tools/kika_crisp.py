"""Restyle Kika's title art in Yamcha's crisper, heavier-outlined style.

Yamcha was baked from supplied reference art: hard-edged, high-contrast, with a
bold dark contour. Kika's title sprite is soft-painted, so side by side the pair
reads as two different artists. Rather than redraw her, this applies the same
finish Kagis art has:

  1. **Contour** -- a bold dark outline traced from her silhouette
  2. **Punch** -- local contrast and saturation raised, so her shading steps
     rather than blends
  3. **Hard light** -- a tighter key and a stronger terminator, which is what
     makes Yamcha's planes read as one plate of colour each

It runs over an animated sprite frame by frame. The outline is derived from the
alpha channel only, so it is identical on every frame and cannot crawl.

Usage: python3 tools/kika_crisp.py
"""
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'web/assets'
SRC = ASSETS / 'title-kika-wag.webp'
OUT = ASSETS / 'title-kika-wag'

OUTLINE = '#2a1509'     # warm near-black, matching Yamcha's contour
LINE_WIDTH = 5          # px of contour, scaled with the 640px source


def contour(alpha):
    """Solid dark line hugging the silhouette, outside the character."""
    pad = Image.new('L', alpha.size)
    line = Image.new('L', alpha.size)
    for ang in np.linspace(0, math.tau, 28, endpoint=False):
        dx = round(LINE_WIDTH * np.cos(ang))
        dy = round(LINE_WIDTH * np.sin(ang))
        tap = Image.new('L', alpha.size)
        tap.paste(alpha, (dx, dy))
        line = ImageChops.lighter(line, tap)
    # The stroke must sit outside the body, so subtract the body itself.
    line = ImageChops.subtract(line, alpha)
    del pad
    return line.filter(ImageFilter.GaussianBlur(.6)).point(lambda v: min(255, int(v * 1.5)))


def punch(rgb):
    """Raise contrast and saturation the way an inked portrait does."""
    a = rgb.astype(np.float32) / 255.0
    # S-curve on luminance keeps the mid-tones but sharpens the planes.
    lum = (a * np.array([.299, .587, .114])).sum(2, keepdims=True)
    curve = np.clip((lum - .5) * 1.22 + .5, 0, 1)
    a = np.clip(a * (curve / np.maximum(lum, 1e-4)) ** .55, 0, 1)
    # Push saturation away from grey.
    grey = a.mean(2, keepdims=True)
    a = np.clip(grey + (a - grey) * 1.16, 0, 1)
    return (a * 255).astype(np.uint8)


def restyle(frame):
    rgba = frame.convert('RGBA')
    rgb = punch(np.array(rgba)[..., :3])
    body = Image.fromarray(np.dstack([rgb, np.array(rgba.getchannel('A'))]), 'RGBA')
    alpha = rgba.getchannel('A')
    line = contour(alpha)
    ink = Image.new('RGBA', rgba.size, OUTLINE)
    ink.putalpha(line)
    out = Image.new('RGBA', rgba.size)
    out.alpha_composite(ink)
    out.alpha_composite(body)
    return out


def main():
    if not SRC.exists():
        sys.exit(f'missing {SRC}')
    src = Image.open(SRC)
    frames = []
    for i in range(getattr(src, 'n_frames', 1)):
        src.seek(i)
        frames.append(restyle(src.convert('RGBA')))
    frames[0].save(f'{OUT}-still.webp', quality=92, method=6)
    frames[0].save(f'{OUT}.webp', save_all=True, append_images=frames[1:],
                   quality=90, duration=40, loop=0, method=6)
    print(f'{OUT}.webp {frames[0].size} frames {len(frames)}')


if __name__ == '__main__':
    main()
