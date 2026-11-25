#!/usr/bin/env python3
"""Build Marco's animation atlases from the supplied character sheets.

The sheets (art/marco-sheet-*.png) are drawn by the artist as N-frame cycles on a
flat dark navy background, with a number badge under each frame and a soft ground
shadow behind the feet. This tool turns them into game atlases:

  run    side view, 12 frames
  idle   front view, 24 frames

Per frame:
  cut      Cut points are found as local minima of per-column ink coverage, not by
           even division: the figures overlap their slots (a rifle crosses into the
           next cell), so an even grid drifts and eventually slices a figure in half.
  crop     Trim to the artwork, EXCLUDING the badge strip. The badges sit below a
           fully empty row, which is a far more reliable boundary than guessing how
           far down the labels start.
  despill  The background is dark navy, but the art is antialiased against it, so
           edges carry a navy blend. Each edge pixel has the background's colour
           pushed out along its own alpha, which is the standard "unpremultiply
           against a known backdrop" fix and is what stops a dark halo appearing
           against the bright quay.
  anchor   Every frame is placed on a common canvas at a fixed ground line and a
           fixed hip x, so the body does not jitter between frames for reasons
           unrelated to the animation.
  scale    One reduction to the size the game draws (56 px). Premultiplied, so the
           transparent pixels do not bleed dark into the edges.

Usage:  python3 tools/build_hero_atlas.py
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'art'
OUT = ROOT / 'web' / 'assets'

DRAWN_H = 56          # must equal heroSize in web/sculpt-play.js
BG = np.array([13, 21, 35])
INK_TOL = 60
ALPHA_CUT = 110


def ink(a, bg=BG, tol=INK_TOL):
    return np.abs(a.astype(int) - bg).sum(axis=2) > tol


def figure_rows(m):
    """Rows belonging to figures, separated from title text and badges.

    Text and badges are short; the character is the only thing roughly 150 px
    tall, so a band is accepted when any column inside it has a tall ink run.
    """
    tall = np.zeros(m.shape[1], bool)
    for x in range(m.shape[1]):
        col = m[:, x]
        best = cur = 0
        for v in col:
            cur = cur + 1 if v else 0
            best = max(best, cur)
        tall[x] = best > 80
    if not tall.any():
        return None
    exposed = m[:, tall].sum(axis=1)
    bands, start = [], None
    for y in range(m.shape[0]):
        on = exposed[y] > 3
        if on and start is None:
            start = y
        if not on and start is not None:
            if y - start > 60:
                bands.append((start, y - 1))
            start = None
    if start is not None and m.shape[0] - start > 60:
        bands.append((start, m.shape[0] - 1))
    return bands


def cut_columns(m, y0, y1, n, lo, hi, min_gap=25, min_ink=3):
    """Gutters between figures: local minima of column ink coverage.

    Not an even division. Figures overlap their slots -- a rifle crosses into the
    next cell, and the idle row has a stray rifle stock at the far left -- so
    equal spacing drifts and eventually cuts a body in half. The gutters are
    real, they are just unevenly spaced. min_gap stops one wide gutter from
    registering as several, and min_ink rejects the speckle inside a figure.
    """
    cols = m[y0:y1 + 1, :hi].sum(axis=0).astype(float)
    sm = np.convolve(cols, np.ones(7) / 7, 'same')
    cand = []
    for x in range(lo + 8, hi - 8):
        window = sm[max(0, x - 14):x + 15]
        if sm[x] <= window.min() + 1e-9 and sm[x] < min_ink:
            cand.append(x)
    # collapse runs of candidates to their middle, then enforce spacing
    ded = []
    for c in cand:
        if ded and c - ded[-1] <= min_gap:
            ded[-1] = (ded[-1] + c) // 2
        else:
            ded.append(c)
    if len(ded) < n - 1:
        raise SystemExit(f'only found {len(ded)} gutters for {n} frames: {ded}')
    if len(ded) > n - 1:
        # keep the subset closest to an even spread, which is how the sheet is laid out
        target = np.linspace(lo, hi, n + 1)[1:-1]
        chosen = sorted({min(ded, key=lambda c: abs(c - t)) for t in target})
        if len(chosen) < n - 1:
            chosen = ded[-(n - 1):]
        ded = chosen
    return [lo] + ded + [hi]


def despill(rgb, a, bg=BG):
    """Push the backdrop colour out of each pixel along its alpha.

    The sheet is composited on navy, so a pixel with alpha t is
    colour = fg*t + bg*(1-t). Solving for fg keeps edges from carrying a dark
    rim once the sprite is drawn on a bright sky.
    """
    out = rgb.astype(float).copy()
    fg = a.astype(float) / 255.0
    live = fg > 0.004
    for c in range(3):
        ch = out[..., c]
        ch[live] = (ch[live] - bg[c] * (1 - fg[live])) / fg[live]
    return np.clip(out, 0, 255)


def key_frame(cell):
    """Cut the figure out of the backdrop.

    The sheets are drawn on a NAVY GRADIENT, not a flat colour, and his jeans are
    navy too. Two simpler approaches both failed visibly:
      * one global threshold -- too tight amputates the jeans, too loose leaves
        the background attached;
      * flood fill against one fixed colour -- the gradient drifts past the
        threshold and the fill stalls, leaving the backdrop welded to the figure.
    So the backdrop is modelled PER ROW from the cell's own margins. Cells are cut
    at the gutters between figures, which guarantees those margin columns are
    background; their median is that row's backdrop colour. The flood fill then
    only has to fight noise, not a gradient.

    Kept pixels are the largest connected component that the fill never reached,
    so the figure survives however dark it is, and specks are dropped.
    """
    from collections import deque

    a = np.array(cell).astype(int)
    h, w, _ = a.shape

    margin = max(3, min(6, w // 12))
    edges = np.concatenate([a[:, :margin, :], a[:, -margin:, :]], axis=1)
    row_bg = np.median(edges, axis=1)                 # (h, 3)
    dist = np.abs(a - row_bg[:, None, :]).sum(axis=2)
    bgish = dist < 26

    reached = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bgish[y, x] and not reached[y, x]:
                reached[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bgish[y, x] and not reached[y, x]:
                reached[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and bgish[ny, nx] and not reached[ny, nx]:
                reached[ny, nx] = True
                q.append((ny, nx))

    solid = ~reached
    if solid.sum() < 200:
        return None

    # keep only the largest connected blob: the character
    lbl = np.zeros((h, w), bool)
    best = []
    ys, xs = np.where(solid)
    for sy in range(ys.min(), ys.max() + 1):
        for sx in range(xs.min(), xs.max() + 1):
            if not solid[sy, sx] or lbl[sy, sx]:
                continue
            comp = []
            dq = deque([(sy, sx)])
            lbl[sy, sx] = True
            while dq:
                y, x = dq.popleft()
                comp.append((y, x))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and solid[ny, nx] and not lbl[ny, nx]:
                        lbl[ny, nx] = True
                        dq.append((ny, nx))
            if len(comp) > len(best):
                best = comp
    keep = np.zeros((h, w), bool)
    for y, x in best:
        keep[y, x] = True
    if keep.sum() < 200:
        return None

    # unpremultiply the boundary ring against that row's backdrop, so the sprite
    # does not carry a dark rim onto the bright quay
    ring = keep & ~_erode(keep)
    rgb = a[:, :, :3].astype(float)
    if ring.any():
        t = np.clip(dist / 26.0, 0.06, 1.0)
        for c in range(3):
            ch = rgb[:, :, c]
            bg_c = np.repeat(row_bg[:, c][:, None], w, axis=1)   # (h, w)
            ch[ring] = (ch[ring] - bg_c[ring] * (1 - t[ring])) / t[ring]
    rgb = np.clip(rgb, 0, 255)

    ys, xs = np.where(keep)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    if y1 - y0 < 20 or x1 - x0 < 8:
        return None
    return Image.fromarray(np.dstack([rgb[y0:y1 + 1, x0:x1 + 1].astype(np.uint8),
                                     np.where(keep[y0:y1 + 1, x0:x1 + 1], 255, 0)
                                     .astype(np.uint8)]), 'RGBA')


def _erode(m):
    out = m.copy()
    out[1:, :] &= m[:-1, :]
    out[:-1, :] &= m[1:, :]
    out[:, 1:] &= m[:, :-1]
    out[:, :-1] &= m[:, 1:]
    return out


def normalise(p, cell_w, cell_h, target_h):
    s = target_h / p.height
    q = p.resize((max(1, round(p.width * s)), target_h), Image.LANCZOS)
    # premultiplied reduction again, to stop dark bleed from transparent pixels
    arr = np.array(q).astype(float)
    al = arr[:, :, 3:255] / 255.0 if False else arr[:, :, 3:] / 255.0
    arr[:, :, :3] *= al
    q = Image.fromarray(arr.astype(np.uint8), 'RGBA')
    a = np.array(q)[:, :, 3] > 40
    band = a[:max(1, target_h // 3), :]
    xs = np.where(band.any(axis=0))[0]
    hip = (xs.min() + xs.max()) // 2 if len(xs) else cell_w // 2
    ys = np.where(a.any(axis=1))[0]
    c = Image.new('RGBA', (cell_w, cell_h), (0, 0, 0, 0))
    c.alpha_composite(q, (cell_w // 2 - hip, cell_h - 1 - ys.max()))
    return c


def build(sheet_path, n, out_name, cell_w, cell_h, layout=None,
          row_index=1, target_h=DRAWN_H):
    """Slice, key and place one animation row.

    `layout` = (y0, y1, x0, pitch) when the row geometry is known. Both sheets
    are laid out on a fixed pitch, and the idle row's figures actually touch,
    so gutter detection cannot separate them there; the measured layout is more
    reliable than a heuristic that silently merges two frames.
    """
    src = Image.open(sheet_path).convert('RGB')
    if layout and len(layout) == 3:          # explicit cut list
        y0, y1, cuts = layout
    elif layout:
        y0, y1, x0, pitch = layout
        cuts = [int(round(x0 + pitch * i)) for i in range(n + 1)]
    else:
        m = ink(np.array(src).astype(int))
        bands = figure_rows(m)
        if not bands:
            raise SystemExit('no figure row found')
        y0, y1 = bands[row_index]
        cuts = cut_columns(m, y0, y1, n, 20, src.width,
                          min_gap=max(25, 900 // n))

    frames = []
    for i in range(n):
        x0c, x1c = cuts[i], cuts[i + 1]
        cell = src.crop((x0c, y0, x1c, y1 + 1))
        k = key_frame(cell)
        if k is None or k.width < 12 or k.height < 30:
            continue
        frames.append(k)
    if len(frames) < n:
        print(f'  ! {out_name}: kept {len(frames)} of {n} frames')

    atlas = Image.new('RGBA', (cell_w * len(frames), cell_h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        atlas.alpha_composite(normalise(f, cell_w, cell_h, target_h), (i * cell_w, 0))
    ART.mkdir(parents=True, exist_ok=True)
    atlas.save(ART / f'{out_name}-source.png')
    arr = np.array(atlas)
    arr[:, :, 3] = np.where(arr[:, :, 3] > ALPHA_CUT, 255, 0)
    atlas = Image.fromarray(arr, 'RGBA')
    OUT.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT / f'{out_name}.webp', 'WEBP', quality=95, method=6, exact=True)
    print(f'  -> {out_name}.webp {atlas.size}  ({len(frames)} cells of {cell_w}x{cell_h})')
    return len(frames)


def main():
    """Build both atlases from the two measured sheet rows.

    Both layouts were measured off the artwork, not assumed:
      run  -- row y291..436, figure gutters at x20..1355, 11 cells.
      idle -- row y478..536 (the row above the badge plates), 11 figures whose
              centres run 258, 342, 426 ... 1096 on an 83.8 px pitch. A sheet
              that labels its own frames 1..12 does not contain twelve idle
              poses: slot 12 that the labels imply is covered by the info panel,
              so cutting to x1209 drags the panel border into the atlas. Eleven
              real cells at the true centres is the honest read.
    """
    RUN_CUTS = [20, 152, 274, 393, 510, 631, 752, 869, 990, 1112, 1232, 1355]
    build(ART / 'marco-sheet-run.png', len(RUN_CUTS) - 1, 'hero-run', 62, 70,
          layout=(291, 436, RUN_CUTS))

    # Idle: derive the cut list from the measured figure centres rather than from
    # the badge plates, which sit a few pixels off and run out of step.
    IDLE_CENTRES = [258, 342, 426, 508, 590, 673, 758, 842, 926, 1010, 1096]
    IDLE_PITCH = 83.8
    idle_cuts = [round(IDLE_CENTRES[0] - IDLE_PITCH / 2 + IDLE_PITCH * i)
                 for i in range(len(IDLE_CENTRES) + 1)]
    build(ART / 'marco-sheet-idle.png', len(IDLE_CENTRES), 'hero-idle', 46, 66,
          layout=(478, 536, idle_cuts))


if __name__ == '__main__':
    main()
