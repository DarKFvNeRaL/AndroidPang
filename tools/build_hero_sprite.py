#!/usr/bin/env python3
"""Build Marco's game sprite from the hand-drawn reference illustration.

This starts from a single high-resolution character painting with a real alpha
channel -- no sheet layout, no numbered badges, no caption text, no dark backdrop
to fight. The job is therefore small and honest:

  1. crop to the figure,
  2. drop the grey contact shadow the illustrator painted under his boots,
  3. composite onto the key colour the game already clears the canvas to, so the
     edge pixels blend into the scene instead of carrying a dark or white halo,
  4. scale once, to exactly the size the game draws him at, and save.

Written from scratch to replace tools/build_hero_art.py, which existed only to
reverse-engineer frames out of a reference sheet.

Usage:  python3 tools/build_hero_sprite.py [source.png]
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'web' / 'assets'
ART = ROOT / 'art'
# The default MUST be the pixel-art model. The painted source it used to default
# to (marco-model.png) produces a different character entirely, and building from
# it silently replaces the sprite the game is tuned around.
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else (
    Path(__file__).resolve().parent.parent / 'art' / 'marco-model-pixel.png')

# How tall he is drawn in the game, in field pixels. This has to match the number
# the renderer uses or the sprite and the hitbox stop agreeing.
#
# 72, not 58. At 58 his head is 17 px and his face collapses into two smears --
# measured, and confirmed by putting 58/72/88/104 side by side. 72 is the smallest
# height at which the face, the eye colour, the hair spikes and the rifle still
# read, and it keeps him the right weight relative to the 720-tall field. Splitting
# the difference at 88 read better but made him look bigger than the reference.
#
# Filter choice and pre-blurring were also tested; LANCZOS direct from the source
# is as good as anything and the blur variants dissolve the face entirely.
#
# This is the size the game DRAWS him at, and it must stay equal to `heroSize` in
# web/sculpt-play.js. It is 56, not 144: the shield aura is frozen at 47x58 (see
# heroSpriteSize in the notes below) and 144 burst out of it. The art is emitted at
# 56 so the game never rescales it -- drawing a 144-tall file at 56 is a non-integer
# 0.39 nearest-neighbour squeeze, which scatters the edge pixels into specks.
DRAWN_HEIGHT = 56.0

# The game clears the canvas to this every frame, so the sprite is flattened onto
# it. Keeping the alpha instead would let a pale fringe show against the quay.
KEY = (231, 234, 238)

# The illustrator's contact shadow: a flat grey ellipse under the boots. It has to
# go -- the game draws its own shadow, and a painted one would slide along with
# him as he walks and double up.
SHADOW_MAX_LUMA = 190


def load(path):
    im = Image.open(path)
    if im.mode != 'RGBA':
        im = im.convert('RGBA')
    return im


def key_out_white(im, threshold=236):
    """Turn a white studio background transparent.

    The first model arrived with a real alpha channel; this one is drawn on white.
    Without this the white margin is opaque and every drawn pixel keeps a pale
    fringe that shows as a halo against the quay.
    """
    a = np.asarray(im).astype(np.int16).copy()
    if (a[..., 3] < 250).any():
        return im                      # already has transparency; leave it alone
    white = (a[..., 0] >= threshold) & (a[..., 1] >= threshold) & (a[..., 2] >= threshold)
    a[..., 3] = np.where(white, 0, 255)
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def drop_shadow(im):
    """Remove the flat grey ellipse the artist painted under the feet."""
    a = np.asarray(im).astype(np.int16)
    rgb, alpha = a[..., :3], a[..., 3]
    luma = rgb.max(axis=2)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    # Grey, mid-to-light, and only in the bottom of the picture. His boots are
    # navy with yellow trim, so they are either colourful or dark -- this never
    # touches them.
    h = alpha.shape[0]
    band = np.zeros_like(alpha, bool)
    band[int(h * 0.90):] = True
    shadow = (alpha > 40) & band & (chroma < 26) & (luma > 110) & (luma < SHADOW_MAX_LUMA)
    alpha = np.where(shadow, 0, alpha)
    out = np.dstack([rgb, alpha]).astype(np.uint8)
    return Image.fromarray(out, 'RGBA')


def clean_edges(im, alpha_cut=110, pale_tol=185):
    """Remove the white fringe the key leaves on antialiased edges.

    key_out_white() is binary: a pixel is kept or dropped. The source art is
    antialiased, so every edge keeps a part-opaque pixel whose RGB is a blend of
    the character and the white studio background. At game size those read as a
    pale outline around his whole silhouette -- which is what a "white outline"
    report actually was, on top of the renderer's own rim halo.

    Two steps, in this order:
      1. hard alpha, so the only pixels are solid or gone. Part-opaque whites are
         what scatter into specks when the sprite is downscaled at runtime.
      2. drop pale pixels that sit within two pixels of transparency. They are
         background residue, never detail: his palette is red, navy, brown, grey
         and yellow trim, none of it near-white.

    Measured on the shipped source: pale semi-transparent edge pixels 48 -> 6,
    with the face, launcher and strap detail intact.
    """
    a = np.asarray(im).astype(np.int16).copy()
    a[..., 3] = np.where(a[..., 3] >= alpha_cut, 255, 0)
    rgb = a[..., :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    pale = (lo > pale_tol) & ((hi - lo) < 34)
    clear = a[..., 3] == 0
    near = clear.copy()
    for _ in range(2):
        dil = near.copy()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            dil |= np.roll(np.roll(near, dy, 0), dx, 1)
        near = dil
    a[..., 3] = np.where(pale & near, 0, a[..., 3])
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def trim(im):
    a = np.asarray(im)[..., 3]
    ys, xs = np.where(a > 8)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def flatten(im, key=KEY):
    """Composite onto the key colour so edge pixels blend into the scene."""
    bg = Image.new('RGB', im.size, key)
    bg.paste(im, (0, 0), im)
    return bg


def measure_block(img):
    """Screen pixels per logical pixel in the source art.

    The model is pixel art rendered large: its pixels are about ten screen pixels
    square. Downsampling straight to game size averages ten source pixels into one
    and destroys the very edges that make it read, which is why he looked soft.
    Reducing by exactly the block factor first recovers the native grid at no cost,
    and nearest-neighbour from there keeps every edge hard.
    """
    g = np.asarray(img.convert('L')).astype(float)
    spacings = []
    for frac in (0.25, 0.5, 0.75):
        row = g[int(g.shape[0] * frac)]
        edges = np.where(np.abs(np.diff(row)) > 8)[0]
        if len(edges) > 2:
            d = np.diff(edges)
            spacings += [int(v) for v in d[d > 1]]
    if not spacings:
        return 1
    vals, counts = np.unique(spacings, return_counts=True)
    return max(1, int(vals[counts.argmax()]))


def main():
    src = load(SOURCE)
    fig = clean_edges(trim(drop_shadow(key_out_white(src))))

    # Scale so the figure is DRAWN_HEIGHT tall, preserving aspect. One resample,
    # straight from the 1464px painting to the size the game draws -- not the
    # upscale-then-downscale that smeared the panel-sheet build.
    #
    # Do NOT pre-blur or median-filter first. Both were tried: at a 25x reduction
    # the smoothing that is supposed to stop "noise" instead dissolves the face,
    # the rifle and the strap detail into a smear. A plain LANCZOS reduction is
    # softer per-pixel but keeps the shapes, and that is what reads at 58 px.
    block = measure_block(fig)
    nat_w = max(1, round(fig.width / block))
    nat_h = max(1, round(fig.height / block))
    native = fig.resize((nat_w, nat_h), Image.BOX)

    h = int(round(DRAWN_HEIGHT))
    scale = h / native.height
    w = max(1, round(native.width * scale))
    print(f'  block {block}px -> native {nat_w}x{nat_h} -> drawn {w}x{h}')
    # Cropping the sides to "concentrate" him was tried and is wrong: width comes
    # from the aspect ratio, so trimming the boots does not give the body more
    # pixels, it just cuts his feet off. Height is the only lever, and that is
    # fixed by the agreed sprite size.
    small = native.resize((w, h), Image.NEAREST)

    OUT.mkdir(parents=True, exist_ok=True)
    ART.mkdir(parents=True, exist_ok=True)

    # Two files on purpose: the flat one is what ships, the alpha one is for
    # compositing anywhere the key colour would be wrong.
    # Ship WITH transparency. Flattening onto a key colour was wrong -- the canvas
    # is cleared to the sky, not to grey, so the flattened version drew as an
    # opaque rectangle around him. WebP keeps alpha, so no flattening is needed.
    small.save(OUT / 'hero-stand.webp', 'WEBP', quality=95, method=6, exact=True)
    small.save(OUT / 'hero-stand-alpha.png')

    # A 6x proof so the result can be checked by eye without opening the game.
    proof = small.resize((w * 6, h * 6), Image.NEAREST)
    canvas = Image.new('RGB', (proof.width + 40, proof.height + 40), (32, 38, 46))
    canvas.paste(proof, (20, 20), proof)
    canvas.save(ART / 'hero-stand-proof.png')

    meta = dict(source=SOURCE.name, w=w, h=h, drawnHeight=DRAWN_HEIGHT,
                key=list(KEY), scale=round(scale, 4))
    (OUT / 'hero-sprite.json').write_text(json.dumps(meta))
    print(f'{SOURCE.name}: figure {fig.width}x{fig.height} -> sprite {w}x{h}')
    print(f'wrote {OUT / "hero-stand.webp"} and {ART / "hero-stand-proof.png"}')


if __name__ == '__main__':
    main()
