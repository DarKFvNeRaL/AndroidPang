#!/usr/bin/env python3
"""Build the run atlas (web/assets/hero-run.webp) from the side-view reference sheet.

The standing sprite cannot be made to run by shearing it -- the legs are a single
rigid mass, so any warp reads as a sliding cardboard cut-out. This tool turns the
generated side-view run sheet (art/run-cycle-sheet.png, 12 cells) into a 12-cell
game atlas: six distinct run poses, each drawn a second time mirrored so the
leading leg alternates.

Pipeline, and why each step exists:

  key     The sheet is drawn on white. A border flood fill removes only the
          background, so highlights inside the character are never eaten.
  grid    The sheet is pixel art on an 8px grid. Taking the MEDIAN of each 8x8
          block recovers the native pixel grid; a plain resize would average
          neighbouring pixels and reintroduce the soft, muddy edges that made the
          standing sprite look out of focus.
  order   The generated sheet's second row repeats its first, so only six poses
          are genuinely distinct. The order below was chosen by a search that
          minimised total pixel difference around the loop: 4,5,11,6,7,10.
  anchor  Frames are normalised to one body height with the ground line and the
          hip at fixed positions, so the body does not jitter or bob between
          frames for reasons other than the animation itself.

Usage:  python3 tools/build_hero_run.py [sheet.png]
"""
import sys
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'art'
OUT = ROOT / 'web' / 'assets'
SHEET = Path(sys.argv[1]) if len(sys.argv) > 1 else ART / 'run-cycle-sheet.png'

BLOCK = 8          # measured: every frame's grid is 8 screen px per art pixel
CELL_H = 41        # common body height, in native art pixels
ORDER = (4, 5, 11, 6, 7, 10)
DRAWN_H = 56       # must equal heroSize in web/sculpt-play.js
ALPHA_CUT = 110


def frames_from_sheet(path):
    """Split the sheet into its cells by finding gaps in the artwork."""
    im = Image.open(path).convert('RGB')
    a = np.array(im).astype(int)
    ink = a.min(axis=2) <= 232                      # anything not near-white
    ys = np.where(ink.any(axis=1))[0]
    rows, start = [], None
    gap = ~ink.any(axis=1)
    for y in range(im.height):
        if gap[y] and start is None:
            start = y
        if not gap[y] and start is not None:
            if y - start >= 4:
                rows.append((start, y))
            start = None
    bands = [(40, 369), (401, 738)] if im.height > 400 else [(ys.min(), ys.max())]
    cells = []
    for y0, y1 in bands:
        sub = ink[y0:y1 + 1]
        cols = sub.any(axis=0)
        runs, s = [], None
        for x in range(len(cols)):
            if cols[x] and s is None:
                s = x
            if not cols[x] and s is not None:
                runs.append((s, x - 1))
                s = None
        if s is not None:
            runs.append((s, len(cols) - 1))
        for x0, x1 in runs:
            if x1 - x0 > 20:
                cells.append((x0, y0, x1, y1))
    return [im.crop((x0, y0, x1 + 1, y1 + 1)) for x0, y0, x1, y1 in cells]


def key_white(im):
    """Flood the white background from the border, so interior highlights stay."""
    a = np.array(im).astype(int)
    white = a.min(axis=2) > 232
    h, w = white.shape
    seen = np.zeros_like(white)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if white[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if white[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and white[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([a.astype(np.uint8), alpha]), 'RGBA')


def to_native_grid(im, block=BLOCK):
    """Median of each block recovers the pixel-art grid without averaging edges."""
    a = np.asarray(im).astype(np.float64)
    h, w, _ = a.shape
    gh, gw = h // block, w // block
    cells = a[:gh * block, :gw * block].reshape(gh, block, gw, block, 4)
    med = np.median(cells, axis=(1, 3)).astype(np.uint8)
    med[..., 3] = np.where(med[..., 3] > 128, 255, 0)
    out = Image.fromarray(med, 'RGBA')
    a = np.array(out)[:, :, 3]
    ys, xs = np.where(a > 0)
    return out.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def normalise(p, cell_w, cell_h, mirror=False):
    """Same body height, ground line and hip position, so frames do not jitter."""
    if mirror:
        p = p.transpose(Image.FLIP_LEFT_RIGHT)
    s = CELL_H / p.height
    q = p.resize((max(1, round(p.width * s)), CELL_H), Image.NEAREST)
    a = np.array(q)[:, :, 3] > 0
    band = a[:CELL_H // 3, :]
    xs = np.where(band.any(axis=0))[0]
    hip = (xs.min() + xs.max()) // 2 if len(xs) else cell_w // 2
    ys = np.where(a.any(axis=1))[0]
    c = Image.new('RGBA', (cell_w, cell_h), (0, 0, 0, 0))
    c.alpha_composite(q, (cell_w // 2 - hip, cell_h - 1 - ys.max()))
    return c


def main():
    raw = frames_from_sheet(SHEET)
    poses = [to_native_grid(key_white(f)) for f in raw]
    print(f'  {len(raw)} cells found, {len({p.size for p in poses})} distinct sizes')

    cell_w, cell_h = 44, CELL_H + 3
    frames = [normalise(poses[i], cell_w, cell_h, False) for i in ORDER]
    frames += [normalise(poses[i], cell_w, cell_h, True) for i in ORDER]

    atlas = Image.new('RGBA', (cell_w * len(frames), cell_h), (0, 0, 0, 0))
    for k, f in enumerate(frames):
        atlas.alpha_composite(f, (k * cell_w, 0))
    ART.mkdir(parents=True, exist_ok=True)
    atlas.save(ART / 'hero-run-source.png')

    s = DRAWN_H / CELL_H
    small = atlas.resize((round(atlas.width * s), round(atlas.height * s)), Image.LANCZOS)
    arr = np.array(small)
    arr[:, :, 3] = np.where(arr[:, :, 3] > ALPHA_CUT, 255, 0)
    small = Image.fromarray(arr, 'RGBA')
    OUT.mkdir(parents=True, exist_ok=True)
    small.save(OUT / 'hero-run.webp', 'WEBP', quality=95, method=6, exact=True)
    print(f'  {len(frames)} frames, cell {cell_w}x{cell_h} -> atlas {small.size}')
    print(f'  wrote {OUT / "hero-run.webp"}')


if __name__ == '__main__':
    main()
