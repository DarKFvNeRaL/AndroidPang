"""Bake marcos3dwithgun.glb into the hero atlas -- plain model, no animation.

The GLB is a single static mesh (332k verts, one material, an 8192x8192 base
colour atlas) with the rifle already modelled into the hands.  There is no
skeleton and no clip, so there is nothing to pose: render it once, tile the
result into every cell the game indexes, and the hero is done.

    /tmp/pwenv/bin/python tools/bake_plain_hero.py [path/to/marcos3dwithgun.glb]

The source GLB is not committed (50 MB); the baked atlas is.
"""

import io
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

from marco3d import load_glb, rasterise, alpha_composite_outline  # noqa: E402

CELL = 128          # baked cell; drawn at heroSize on screen
SS = 2              # supersample before downscale
CELLS = 18          # run 0-7, idle 8-13, shoot 14-17
VIEW = 'front'      # the authored pose faces camera, rifle across the chest
OUT = os.path.join(ROOT, 'web', 'assets')
ART = os.path.join(ROOT, 'art')

DEFAULT_SRC = [
    os.path.join(ROOT, 'marcos3dwithgun.glb'),
    '/tmp/withgun.glb',
]


def primitive(js, bn):
    def acc(i):
        a = js['accessors'][i]
        bv = js['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        comp = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]
        dt = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]
        return np.frombuffer(bn, dtype=dt, count=a['count'] * comp,
                             offset=off).reshape(a['count'], comp)

    prim = js['meshes'][0]['primitives'][0]
    pos = acc(prim['attributes']['POSITION']).astype(np.float64)
    uv = acc(prim['attributes']['TEXCOORD_0']).astype(np.float64)
    tris = acc(prim['indices']).astype(np.int64).ravel().reshape(-1, 3)
    img = js['images'][0]
    bv = js['bufferViews'][img['bufferView']]
    off = bv.get('byteOffset', 0)
    tex = np.array(Image.open(io.BytesIO(bn[off:off + bv['byteLength']])).convert('RGB'))
    return pos, uv, tris, tex


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else next(
        (p for p in DEFAULT_SRC if os.path.exists(p)), None)
    if not src or not os.path.exists(src):
        raise SystemExit('marcos3dwithgun.glb not found; pass its path')

    js, bn = load_glb(src)
    pos, uv, tris, tex = primitive(js, bn)
    print(f'{os.path.basename(src)}: {len(pos)} verts, {len(tris)} tris, '
          f'texture {tex.shape[1]}x{tex.shape[0]}')

    big = CELL * SS
    img, hit = rasterise(pos, np.zeros_like(pos), tris, big, big, uv=uv,
                         texture=tex, view=VIEW, min_area=0.0,
                         light=(0.25, 0.90, 0.40))
    if not hit.any():
        raise SystemExit('empty render')
    img, alpha = alpha_composite_outline(img, hit, thick=1)
    rgba = np.dstack([np.clip(img, 0, 1) ** (1 / 2.2) * 255, alpha]).astype(np.uint8)
    cell = np.array(Image.fromarray(rgba, 'RGBA').resize((CELL, CELL), Image.LANCZOS))

    ys, xs = np.where(cell[:, :, 3] > 128)
    print(f'  figure spans rows {ys.min()}..{ys.max()} of {CELL}, '
          f'cols {xs.min()}..{xs.max()}')

    atlas = Image.new('RGBA', (CELL * CELLS, CELL), (0, 0, 0, 0))
    for i in range(CELLS):
        atlas.alpha_composite(Image.fromarray(cell, 'RGBA'), (i * CELL, 0))
    os.makedirs(ART, exist_ok=True)
    atlas.save(os.path.join(ART, 'hero3d-atlas.png'))
    atlas.save(os.path.join(OUT, 'hero-3d.webp'), 'WEBP', quality=95,
               method=6, exact=True)
    print(f'wrote {OUT}/hero-3d.webp {atlas.size} ({CELLS} identical cells)')


if __name__ == '__main__':
    main()
