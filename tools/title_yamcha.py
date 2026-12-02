"""Bake Yamcha's title-card wag from the supplied character reference.

`white_mesh.glb` was the only artwork of Yamcha, and it is a 10,000-point scan
with no faces, no normals and no skeleton. Projected to a sprite it read as a
flat orange mass: no eyes, no markings, and -- because a point cloud cannot be
posed -- standing four-square while Kika sat. The reference art supplied for the
two dogs fixes all of that at the source, so this bakes from it instead.

The wag is Kika's own motion model, measured from her 64-frame sprite: the tail
sweeps and the body stays almost rigid. She moves the tail about its base with a
smooth displacement field, which is why there is no seam where tail meets hip;
the same field is used here, so the two dogs wag in step.

The reference is a single layered image of both dogs. Yamcha is the left figure;
this cuts him out, trims to his silhouette and animates him.

Usage: python3 tools/title_yamcha.py
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'web/assets'
REF = ROOT / 'art/title-heroes/yamcha-kika-reference.png'
OUT = ASSETS / 'title-yamcha'

FRAMES = 64
HEIGHT = 700            # rendered height in the menu, before CSS scales it
SWEEP = 0.25            # radians at the tip; matches Kika's 25 px of travel
PAD = 30                # transparent margin the tail sweeps into


def cut(path=REF):
    """Take Yamcha out of the two-dog reference sheet."""
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    solid = a[..., 3] > 128
    cols = np.nonzero(solid.any(0))[0]
    # Split on the empty gutter between the two figures.
    gaps = np.diff(cols)
    cut = cols[np.argmax(gaps)] + 1 if len(gaps) else cols[-1]
    left = im.crop((cols.min(), 0, cut, im.height))
    box = left.getbbox()
    return left.crop(box)


def _tail_field(w, h, t):
    """Displacement that swings the tail about its base and moves nothing else.

    Measured off the cut figure: the tail reaches the left edge between y=0.62h
    and y=0.92h, and its base meets the hip near (0.36w, 0.90h).

    The weight is gated by *region*, not by distance from the base. A radial
    falloff looks right on a tail-only silhouette but is wrong on a whole dog:
    the head is further from the tail base than the tail tip is, so it picks up
    full influence and the dog appears to slide. Here a pixel only moves if it
    is left of the base and low on the body, which is where the tail is.
    """
    base_x, base_y = .36 * w, .90 * h
    ys, xs = np.mgrid[0:h, 0:w].astype(float)
    # Nothing right of the base moves; influence ramps in towards the tip.
    left = np.clip((base_x - xs) / (.30 * w), 0, 1)
    # Nothing above the ribcage moves; the tail hangs below it.
    low = np.clip((ys - .55 * h) / (.28 * h), 0, 1)
    weight = (left * low) ** 1.3
    # Kika's tail beats three times per 64-frame loop (measured from her
    # sprite by FFT: 3 cycles, 25 px of travel). Match it exactly.
    # Negated so the tail swings in the same *screen* direction as Kika's
    # at the same instant: his tail hangs left, hers right, so an unmirrored
    # curve reads as them wagging against each other.
    ang = -SWEEP * math.sin(3 * t) * weight
    rx, ry = xs - base_x, ys - base_y
    return xs - ry * ang, ys + rx * ang


def warm_to_brown(figure):
    """Push the coat from orange toward light brown.

    The reference art's fur sits near 24 deg of hue, which reads orange at
    gameplay scale. Rotating toward yellow, easing the saturation and lifting
    the value turns it into tan. Cream bib, pink tongue and dark nose are
    protected: very light pixels (the cream) only rotate a third as far, and
    near-grey or near-black pixels are left alone.

    HSV conversion goes through Pillow, which does it in C. A hand-rolled
    vectorised version of the same transform produced inverted pinks.
    """
    rgb = figure.convert('RGB')
    hsv = np.asarray(rgb.convert('HSV'), dtype=np.int16)
    alpha = np.asarray(figure.getchannel('A'))
    h, s, v = hsv[..., 0], hsv[..., 1], hsv[..., 2]

    coat = (s > 30) & (v > 30)          # skip grey and near-black
    cream = v > 219                     # bib, socks, specular
    h = np.where(coat, (h + np.where(cream, 2, 6)) % 256, h)
    s = np.where(coat & ~cream, (s * .85).astype(np.int16), s)
    v = np.where(coat & ~cream, np.minimum(255, v * 1.06).astype(np.int16), v)

    out = Image.fromarray(np.dstack([h, s, v]).astype(np.uint8), 'HSV').convert('RGB')
    out.putalpha(figure.getchannel('A'))
    return out


def frames(figure):
    """Swing the tail across 64 frames, sampling premultiplied to avoid halos."""
    w, h = figure.size
    # Bilinear interpolation must run on premultiplied colour. Sampling straight
    # RGBA drags the black of fully transparent pixels into the tail's edge,
    # which shows up as dark smears and a sooty outline on the sweep.
    f = np.asarray(figure, dtype=np.float32)
    alpha = f[..., 3:4] / 255.0
    premul = np.concatenate([f[..., :3] * alpha, f[..., 3:4]], axis=2)

    out = []
    for i in range(FRAMES):
        t = math.tau * i / FRAMES
        xs, ys = _tail_field(w, h, t)
        x0 = np.clip(np.floor(xs).astype(int), 0, w - 2)
        y0 = np.clip(np.floor(ys).astype(int), 0, h - 2)
        fx, fy = (xs - x0)[..., None], (ys - y0)[..., None]
        top = premul[y0, x0] * (1 - fx) + premul[y0, x0 + 1] * fx
        bot = premul[y0 + 1, x0] * (1 - fx) + premul[y0 + 1, x0 + 1] * fx
        warped = top * (1 - fy) + bot * fy
        a = warped[..., 3:4]
        rgb = np.divide(warped[..., :3], np.maximum(a / 255.0, 1e-6))
        out.append(Image.fromarray(
            np.clip(np.concatenate([rgb, a], axis=2), 0, 255).astype(np.uint8),
            'RGBA'))
    return out


def pad(figure):
    """Transparent margin on the left, into which the tail sweeps."""
    out = Image.new('RGBA', (figure.width + PAD, figure.height), (0, 0, 0, 0))
    out.alpha_composite(figure, (PAD, 0))
    return out


def main():
    figure = cut()
    scale = HEIGHT / figure.height
    figure = figure.resize((round(figure.width * scale), HEIGHT),
                           Image.Resampling.LANCZOS)
    figure = pad(figure)
    figure = warm_to_brown(figure)
    seq = frames(figure)
    seq[0].save(f'{OUT}-still.webp', quality=92, method=6)
    seq[0].save(f'{OUT}.webp', save_all=True, append_images=seq[1:], quality=90,
                duration=40, loop=0, method=6)
    print(f'{OUT}.webp {figure.size} frames {len(seq)}')


if __name__ == '__main__':
    main()
