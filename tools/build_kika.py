"""Rebuild Kika's companion atlas Y from the user's clean animation frames.

Source: art/kika animations/clean {Idle,walking,running,pouce} (1920x1080 PNG,
pre-matted, facing left). The four clean clips replace idleN / walkN / runN /
pounceN; leapN, biteN, turnN and barkN keep their existing cells bit-exact.

Placement reproduces the V5 pipeline (measured against the old cells):
  * HD cell 384x336, scale 185/874 (idle median height), not mirrored
    (the runtime mirrors the Y atlas itself);
  * every frame's solid-body centre lands on x = 189;
  * idle / walk / run sit on a per-folder ground line (fitted offsets);
  * pounceN is pose-only: each frame's lowest paw sits on the ground.

Kika's pixels are used exactly as supplied (no tail-tip recolour, no shadow
pass). The only clean-up is the standing haze rule: semi-transparent
(alpha < 128) pixels farther than HAZE_KEEP source px from any solid pixel
are background haze and are cleared; solid pixels are never touched.

The script reads the current atlas layout from kikaYLen in web/kika-dog.js,
copies the kept cells from the current atlases, writes both atlases
(lossless WebP) and updates kikaYLen. Base atlas = Lanczos half of the HD one.

Usage: python3 tools/build_kika.py [--src build/kika-clean] [--dry-run]
"""
import argparse
import re
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None
ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
JS = WEB / 'kika-dog.js'
ATLAS = WEB / 'assets' / 'kika-motions-y.webp'
# HD (2x) master: not shipped since PopAttackV3-opt1, kept as the build source.
ATLAS_HD = ROOT / 'tools' / 'kika-source' / 'kika-motions-hd-y.webp'

COLS, ROWS = 16, 8
CW, CH = 384, 336            # HD cell
SCALE = 185 / 874
CENTRE_X = 189.0
SOLID = 128
HAZE_KEEP = 4.0

CLIPS = ['idleN', 'walkN', 'runN', 'pounceN', 'leapN', 'biteN', 'turnN', 'barkN']
# clip -> (folder, vertical rule). Numbers are the fitted V5 ground offsets
# (cell y = SCALE * source y + offset); 'feet' = lowest paw on POUNCE_GROUND.
SOURCES = {
    'idleN': ('clean Idle', 81.2),
    'walkN': ('clean walking', 82.4),
    'runN': ('clean running', 84.4),
    'pounceN': ('clean pouce', 'feet'),
}
POUNCE_GROUND = 295.3


def frames(folder):
    files = [p for p in folder.iterdir() if p.suffix.lower() == '.png']
    return sorted(files, key=lambda p: int(p.stem))


def dehaze(rgba):
    a = rgba[..., 3]
    solid = a >= SOLID
    far = ndimage.distance_transform_edt(~solid) > HAZE_KEEP
    drop = far & (a > 0)
    out = rgba.copy()
    out[drop] = 0
    return out, int(drop.sum()), int(a[drop].astype(np.int64).sum())


def render(rgba, rule):
    a = rgba[..., 3]
    ys, xs = np.nonzero(a >= SOLID)
    cx = (xs.min() + xs.max()) / 2
    tx = CENTRE_X - SCALE * cx
    ty = POUNCE_GROUND - SCALE * ys.max() if rule == 'feet' else rule
    pad = 800
    canvas = Image.new('RGBA', (rgba.shape[1] + 2 * pad, rgba.shape[0] + 2 * pad))
    canvas.paste(Image.fromarray(rgba), (pad, pad))
    x0, y0 = -tx / SCALE + pad, -ty / SCALE + pad
    # RGBA resize is premultiplied internally by Pillow.
    cell = canvas.resize((CW, CH), Image.BICUBIC, box=(x0, y0, x0 + CW / SCALE, y0 + CH / SCALE))
    return np.asarray(cell), tx, ty


def current_lens():
    m = re.search(r'const kikaYLen=\[([0-9,\s]+)\];', JS.read_text())
    return [int(v) for v in m.group(1).split(',')]


def cell_of(atlas, j, w, h):
    return atlas[j // COLS * h:(j // COLS + 1) * h, j % COLS * w:(j % COLS + 1) * w]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--src', default=str(ROOT / 'build' / 'kika-clean'))
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()
    src = Path(args.src)

    old_lens = current_lens()
    old_base = [sum(old_lens[:i]) for i in range(len(old_lens))]
    hd_old = np.asarray(Image.open(ATLAS_HD).convert('RGBA'))
    lo_old = np.asarray(Image.open(ATLAS).convert('RGBA'))
    assert hd_old.shape == (ROWS * CH, COLS * CW, 4) and lo_old.shape == (ROWS * CH // 2, COLS * CW // 2, 4)

    hd_cells, lo_cells, lens, report = [], [], [], []
    for ci, clip in enumerate(CLIPS):
        if clip in SOURCES:
            folder, rule = SOURCES[clip]
            paths = frames(src / folder)
            for p in paths:
                with Image.open(p) as im:
                    rgba = np.asarray(im.convert('RGBA'))
                clean, n, asum = dehaze(rgba)
                cell, tx, ty = render(clean, rule)
                hd_cells.append(cell)
                lo_cells.append(None)
                report.append(f'{clip:8s} {folder}/{p.name:9s} tx {tx:7.2f} ty {ty:7.2f} haze px cleared {n:8d} (alpha sum {asum})')
            lens.append(len(paths))
        else:
            for k in range(old_lens[ci]):
                j = old_base[ci] + k
                hd_cells.append(cell_of(hd_old, j, CW, CH).copy())
                lo_cells.append(cell_of(lo_old, j, CW // 2, CH // 2).copy())
            lens.append(old_lens[ci])
            report.append(f'{clip:8s} kept {old_lens[ci]} cells bit-exact (old cells {old_base[ci]}-{old_base[ci] + old_lens[ci] - 1})')
    total = sum(lens)
    assert total <= COLS * ROWS, total

    hd = np.zeros_like(hd_old)
    lo = np.zeros_like(lo_old)
    for j, (h, l) in enumerate(zip(hd_cells, lo_cells)):
        cell_of(hd, j, CW, CH)[:] = h
        if l is None:
            l = np.asarray(Image.fromarray(h).resize((CW // 2, CH // 2), Image.LANCZOS))
        cell_of(lo, j, CW // 2, CH // 2)[:] = l

    print('\n'.join(report))
    print('clip lengths', lens, 'total cells', total)
    if args.dry_run:
        return
    Image.fromarray(hd).save(ATLAS_HD, 'WEBP', lossless=True, quality=100, method=6)
    Image.fromarray(lo).save(ATLAS, 'WEBP', lossless=True, quality=100, method=6)
    text = JS.read_text()
    new, n = re.subn(r'const kikaYLen=\[[0-9,\s]+\];', 'const kikaYLen=[' + ','.join(map(str, lens)) + '];', text)
    assert n == 1
    JS.write_text(new)
    print('wrote', ATLAS.name, ATLAS_HD.name, 'and kikaYLen in', JS.name)


if __name__ == '__main__':
    main()
