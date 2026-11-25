#!/usr/bin/env python3
"""Cut the drawn Marco out of the reference sheet into a game atlas.

The sheet is a 1774x887 contact sheet: two strips of 11 drawings, plus a
"Views in Game" panel with one back shooting pose.

Only the first strip is used. The second strip is the same cycle drawn as a
close-up -- the head fills the frame and both shoes are cut off at the bottom
edge -- so it cannot serve as a full-body run cycle. That leaves 11 distinct
full-body drawings against the 24 the sheet's own label claims; the art simply
does not contain more, and duplicating frames to reach 24 would step.

Background removal is a flood fill from each cell's border, not a colour key.
The art has near-black outlines and the sheet background is dark navy; a global
threshold big enough to remove the background also eats the linework. Flooding
only reaches background pixels that touch the edge, so interior darks survive.
"""
import json, pathlib
import numpy as np
from PIL import Image
from collections import deque

SHEET = pathlib.Path('/tmp/sheet.png')
OUT   = pathlib.Path('/home/user/AndroidPang/web/assets')
ART   = pathlib.Path('/home/user/AndroidPang/art')
BG    = np.array([12, 21, 36])

# Frame bounds measured from the sheet (x0, x1 inclusive), row 1 of the strips.
RUN_X = [(27,144),(162,267),(291,385),(407,498),(517,609),(616,710),
         (710,829),(842,953),(974,1079),(1103,1204),(1220,1334)]
RUN_Y = (92, 216)
# The back pose sits inside the "Views in Game" panel. These bounds stop short
# of the panel's rounded border and the caption text below it -- the first
# attempt cropped to the panel and carried the caption's letters into the atlas,
# which drew as a dark slab behind his head during a shot.
BACK_X = (1500, 1558)
BACK_Y = (541, 737)

COLS = 6        # wraps to two rows; a 3852px-wide atlas is too close to the
                # 4096 texture limit on low-end Android GPUs


def cut(img):
    """RGBA crop with edge-connected background made transparent.

    The plate colour is not constant across the sheet -- the "Views in Game"
    panel sits a dozen levels lighter than the run strips -- so the key is taken
    from each crop's own border rather than from one global constant. Getting
    this wrong is not subtle: with a fixed key the flood was blocked at the
    border, no background was removed at all, and the pose drew as a dark slab.
    """
    rgb = np.asarray(img.convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    # Region growing, not a global threshold. The plate has a soft gradient
    # across the sheet and his navy trousers sit only a few levels away from it,
    # so any single cutoff either misses background or eats his legs. Growing
    # outward from the border and accepting a pixel only when it is within a few
    # levels of the neighbour it grew from follows the gradient and still stops
    # dead at the character's outline, which is a hard 15-40 level jump.
    # Growth alone follows a slow gradient straight into the hair, and a colour
    # cutoff alone either misses the plate's gradient or eats the trousers, so
    # a pixel needs BOTH: plate-coloured enough, and continuous with the pixel it
    # grew from.
    flat = rgb.reshape(-1, 3)
    packed = (flat[:, 0] << 16) | (flat[:, 1] << 8) | flat[:, 2]
    vals, counts = np.unique(packed, return_counts=True)
    mode = int(vals[counts.argmax()])
    plate = np.array([(mode >> 16) & 255, (mode >> 8) & 255, mode & 255], float)
    plate_like = np.abs(rgb - plate).max(axis=2) <= 22.0
    step_tol = 4.0
    h, w, _ = rgb.shape
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not seen[y, x]:
                seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        here = rgb[y, x]
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            ny, nx = y+dy, x+dx
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and plate_like[ny, nx]:
                if np.abs(rgb[ny, nx] - here).max() <= step_tol:
                    seen[ny, nx] = True; q.append((ny, nx))

    # Soften the cut by one pixel: anything touching transparent background
    # becomes semi-transparent, so the edge does not read as a hard fringe
    # against the pale quay.
    grow = np.zeros_like(seen)
    for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
        grow |= np.roll(seen, (dy, dx), (0, 1))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    alpha = np.where(grow & ~seen, 170, alpha).astype(np.uint8)
    return Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha]), 'RGBA')


def despeckle(spr, min_px=120):
    """Drop isolated specks left behind by the sheet's labels and panel edges.

    The character is one large connected blob; anything smaller than min_px is
    debris. Without this a stray letter from the sheet's numbering rode along in
    a cell and blinked into view beside him mid-run.
    """
    a = np.asarray(spr).copy()
    alpha = a[..., 3] > 40
    h, w = alpha.shape
    lab = np.zeros((h, w), np.int32)
    keep = np.zeros((h, w), bool)
    cur = 0
    for sy in range(h):
        for sx in range(w):
            if not alpha[sy, sx] or lab[sy, sx]:
                continue
            cur += 1
            q = deque([(sy, sx)]); lab[sy, sx] = cur
            members = []
            while q:
                y, x = q.popleft(); members.append((y, x))
                for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                    ny, nx = y+dy, x+dx
                    if 0 <= ny < h and 0 <= nx < w and alpha[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur; q.append((ny, nx))
            if len(members) >= min_px:
                for y, x in members:
                    keep[y, x] = True
    a[..., 3] = np.where(keep, a[..., 3], 0).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def metrics(spr):
    """sole line, hair top and the horizontal anchor used to line frames up."""
    a = np.asarray(spr)
    alpha = a[..., 3] > 40
    ys, xs = np.where(alpha)
    sole = int(ys.max())
    r, g, b = a[...,0].astype(int), a[...,1].astype(int), a[...,2].astype(int)
    hair = alpha & (r > 70) & (r < 190) & (g > 25) & (g < 120) & (b < 110) & (r - b > 30)
    hy, hx = np.where(hair)
    top = int(hy.min()) if len(hy) else int(ys.min())
    # Anchor on the head, not the bounding box: the rifle sticks out a different
    # distance every frame and centring on the box made the torso jitter.
    ax = float(np.median(hx)) if len(hx) else float(xs.mean())
    return dict(sole=sole, top=top, ax=ax, minx=int(xs.min()), maxx=int(xs.max()))


def place(spr, m, scale, anchor_ax, cw, ch):
    """Paste a sprite into a cw x ch slot with its soles on the bottom edge and
    its head anchor on the slot's vertical centre line."""
    nw, nh = max(1, round(spr.size[0] * scale)), max(1, round(spr.size[1] * scale))
    s = spr.resize((nw, nh), Image.LANCZOS)
    cell = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    x = max(0, round(cw / 2 - (m['ax'] + .5) * scale))
    y = round(ch - 2 - m['sole'] * scale)
    assert x >= 0 and y >= 0, (x, y, cw, ch)
    cell.alpha_composite(s, (x, y))
    return cell, x, y


def main():
    img = Image.open(SHEET)
    run_sprites = [despeckle(cut(img.crop((x0, RUN_Y[0], x1 + 1, RUN_Y[1] + 1))))
                   for x0, x1 in RUN_X]
    back = despeckle(cut(img.crop((BACK_X[0], BACK_Y[0], BACK_X[1] + 1, BACK_Y[1] + 1))))

    run_m = [metrics(s) for s in run_sprites]
    body = float(np.median([m['sole'] - m['top'] for m in run_m]))
    # Draw at 2.2x the sheet's own pixels: big enough that the 64px on-screen
    # figure is a clean downscale, and every frame shares one scale so his height
    # never pops between frames.
    scale = 2.2
    anchor = float(np.median([m['ax'] for m in run_m]))

    # Slot size comes from the scaled art, not a guess: the rifle sticks out a
    # different distance on every frame, so the widest scaled frame sets the
    # width and none of them can be clipped.
    # The slot must reach as far either side of the head anchor as the widest
    # frame does, so mirroring flips the figure about its own head instead of
    # sliding it sideways.
    reach = max(max(m['ax'] - m['minx'], m['maxx'] - m['ax']) for m in run_m)
    cw = round(reach * 2 * scale) + 16
    ch = round(max(m['sole'] for m in run_m) * scale) + 12
    cells = [place(s, m, scale, anchor, cw, ch)[0] for s, m in zip(run_sprites, run_m)]

    # The back pose carries the rifle above his head, so scale it so his *body*
    # matches the run frames and give the cell room for the raised barrel.
    bm = metrics(back)
    bcell_w = round(max(bm['ax'] - bm['minx'], bm['maxx'] - bm['ax']) * 2 * scale) + 10
    bcell_h = round(bm['sole'] * scale) + 10
    bcell, _, _ = place(back, bm, scale, bm['ax'], bcell_w, bcell_h)
    BACK_W, BACK_H = bcell.size

    rows = (len(cells) + COLS - 1) // COLS
    atlas = Image.new('RGBA', (COLS * cw, rows * ch), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        atlas.paste(c, ((i % COLS) * cw, (i // COLS) * ch))
    OUT.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT / 'hero-run.webp', 'WEBP', quality=92, method=6)
    bcell.save(OUT / 'hero-back.webp', 'WEBP', quality=92, method=6)

    meta = dict(cellW=cw, cellH=ch, cols=COLS, frames=len(cells),
                backW=BACK_W, backH=BACK_H)
    (OUT / 'hero-art.json').write_text(json.dumps(meta))
    ART.mkdir(exist_ok=True)
    # Contact sheets for eyeballing the cut.
    flat = Image.new('RGB', atlas.size, (236, 226, 206)); flat.paste(atlas, (0, 0), atlas)
    flat.save(ART / 'hero-run-atlas.png')
    bflat = Image.new('RGB', bcell.size, (236, 226, 206)); bflat.paste(bcell, (0, 0), bcell)
    bflat.save(ART / 'hero-back-pose.png')

    print('run frames', len(cells), 'atlas', atlas.size)
    print('body px', body, 'scale', round(scale, 3))
    print('back', bcell.size)
    print('sizes', (OUT/'hero-run.webp').stat().st_size, (OUT/'hero-back.webp').stat().st_size)
    for i, m in enumerate(run_m):
        print(f'  f{i:02d} sole={m["sole"]:3d} top={m["top"]:3d} body={m["sole"]-m["top"]:3d}')


if __name__ == '__main__':
    main()
