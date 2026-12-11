"""Bake the V5-tweak1 cosmic title screen assets.

Usage: python3 tools/cosmic_title.py

Sources (art/title-cosmos/):
  cosmic-bg.png      painted sky, 1584x672. The ringed planet was moved from
                     the lower left (hidden by Marcos's medallion) to the upper
                     right, between the galaxy and the right-hand nebula.
  asteroid-raw.png   flat-topped floating rock on a magenta key, 1408x768.

Outputs (web/assets/):
  title-cosmos.webp    the sky (static, painted once under the overlay vignette)
  title-asteroid.webp  keyed, cropped rock, 760 px wide
  title-stars-a.webp   600x300 transparent twinkle tile (seed 7, 38 stars)
  title-stars-b.webp   600x300 transparent twinkle tile (seed 11, 30 stars)
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'art/title-cosmos'
ASSETS = ROOT / 'web/assets'

ASTEROID_W = 760
TILE = (600, 300)


def bake_sky():
    sky = Image.open(SRC / 'cosmic-bg.png').convert('RGB')
    sky.save(ASSETS / 'title-cosmos.webp', 'WEBP', quality=90, method=6)


def key_magenta(img):
    a = np.asarray(img.convert('RGB'), dtype=float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # How strongly a pixel leans to the magenta key (grey rock is ~0, key ~230).
    m = np.minimum(r, b) - g
    t = np.clip((m - 45) / (150 - 45), 0, 1)
    alpha = 1 - t * t * (3 - 2 * t)
    # Despill: pull any remaining magenta cast back to neutral.
    spill = np.clip(m, 0, None)
    a[..., 0] = r - spill
    a[..., 2] = b - spill
    out = np.dstack([np.clip(a, 0, 255), alpha * 255]).astype('uint8')
    im = Image.fromarray(out, 'RGBA')
    # Drop stray specks before cropping.
    hard = Image.fromarray(((alpha > 0.08) * 255).astype('uint8'))
    return im.crop(hard.getbbox())


def bake_asteroid():
    rock = key_magenta(Image.open(SRC / 'asteroid-raw.png'))
    h = round(rock.height * ASTEROID_W / rock.width)
    rock = rock.resize((ASTEROID_W, h), Image.LANCZOS)
    rock.save(ASSETS / 'title-asteroid.webp', 'WEBP', quality=88, method=6)


def star_tile(seed, count):
    rng = np.random.default_rng(seed)
    w, h = TILE
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    rgba = np.zeros((h, w, 4))
    tints = [(255, 255, 255), (205, 228, 255), (255, 236, 200), (190, 210, 255)]
    for _ in range(count):
        cx, cy = rng.uniform(4, w - 4), rng.uniform(4, h - 4)
        rad = rng.uniform(1.0, 2.1)
        col = np.array(tints[rng.integers(len(tints))], dtype=float)
        # Wrap distances so stars crossing an edge tile seamlessly.
        dx = np.minimum(abs(xx - cx), w - abs(xx - cx))
        dy = np.minimum(abs(yy - cy), h - abs(yy - cy))
        d = np.hypot(dx, dy)
        core = np.maximum(np.clip(1.7 * np.exp(-(d / rad) ** 2), 0, 1),
                          0.45 * np.exp(-(d / (rad * 3.4)) ** 2))
        if rng.random() < 0.18:  # a few four-point sparkles
            core = np.maximum(core, 0.55 * np.exp(-(dy / 0.6) ** 2 - (dx / (rad * 4.5)) ** 2))
            core = np.maximum(core, 0.55 * np.exp(-(dx / 0.6) ** 2 - (dy / (rad * 4.5)) ** 2))
        a = np.clip(core * rng.uniform(0.75, 1.0), 0, 1)
        old = rgba[..., 3:4]
        new = a[..., None]
        rgba[..., :3] = rgba[..., :3] * (1 - new) + col * new
        rgba[..., 3:4] = old + new * (1 - old)
    out = rgba.copy()
    out[..., 3] *= 255
    return Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')


def bake_stars():
    star_tile(7, 38).save(ASSETS / 'title-stars-a.webp', 'WEBP', quality=90, method=6)
    star_tile(11, 30).save(ASSETS / 'title-stars-b.webp', 'WEBP', quality=90, method=6)


def main():
    bake_sky()
    bake_asteroid()
    bake_stars()
    for name in ('title-cosmos', 'title-asteroid', 'title-stars-a', 'title-stars-b'):
        p = ASSETS / f'{name}.webp'
        print(f'{p.relative_to(ROOT)}  {Image.open(p).size}  {p.stat().st_size:,} B')


if __name__ == '__main__':
    main()
