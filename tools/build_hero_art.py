#!/usr/bin/env python3
"""Cut Marco's three animation strips out of the reference sheet.

The sheet is 1536x1024 and carries three strips, each 24 frames in two rows of
twelve:

  RUNNING   front... side view, rows at y~50-110 and y~150-215
  IDLE      front view, rows at y~395-440 and y~495-540
  SHOOT-UP  side -> back -> shoot up -> back -> side, rows y~745-800 / 845-900

Background removal is region growing from each cell's border, gated on the plate
colour. That pairing is what works on this art: a global threshold either misses
the plate's gradient or eats his navy trousers, and growth alone follows the
gradient straight into his hair.
"""
import json, pathlib
from collections import deque
import numpy as np
from PIL import Image

SHEET = pathlib.Path('/tmp/arena-coding-uploads/Marcos complete animation.png')
OUT   = pathlib.Path('/home/user/AndroidPang/web/assets')
ART   = pathlib.Path('/home/user/AndroidPang/art')

# Each strip is 12 columns per row, two rows. The column pitch and the centre of
# the first frame were read off the sheet's own number badges -- splitting on the
# gaps between sprites does not work, because neighbouring frames overlap: the
# rifle of one crosses the boot of the next. Rows are (sprite band y0, y1).
# Measured column centres, not a fitted lattice. Each strip is a 12-wide row of
# drawings, but the settings panel on the right of the sheet covers the 12th
# drawing of the run and idle rows -- there is genuinely nothing to extract
# there -- so those two strips carry the 11 that are visible. Shoot is clear and
# keeps all 12. The lattice equations were drifting a few pixels by the last
# column, which sliced heads, so the centres are written out.
STRIPS = {
    #  name: (sprite y bands, [row0 centres], [row1 centres])
    'run':   ([(52, 128), (140, 212)],
              [262, 342, 426, 508, 589, 670, 752, 836, 918, 1002, 1084],
              [264, 339, 426, 507, 590, 670, 752, 836, 917, 1001, 1084]),
    'idle':  ([(396, 479), (478, 553)],
              [260, 342, 425, 508, 590, 673, 758, 843, 926, 1010, 1096],
              [260, 342, 426, 508, 592, 674, 758, 843, 928, 1013, 1096]),
    'shoot': ([(708, 806), (822, 898)],
              [331, 402, 474, 546, 617, 689, 760, 832, 908, 976, 1046, 1118],
              [332, 406, 476, 546, 618, 690, 762, 833, 906, 977, 1049, 1122]),
}
# Half a column of clearance around each centre; wide enough for the rifle.
HALF_W = 41
# The sheet prints a numbered pill under every drawing, and on the idle and shoot
# strips it overlaps the soles vertically, so a row band alone cannot exclude it.
# These row ranges are the pills; they are painted out before anything is
# measured, which also stops a badge from inflating a frame's height.
BADGE_ROWS = [(118, 141), (205, 229), (459, 477), (541, 563), (800, 824), (890, 914)]
# The settings panel's teal border sits at x=1174 and was landing in the atlas as
# a stray cyan sliver, so no sample may reach past this.
X_LIMIT = 1170

SCALE = 1.0
COLS  = 6


def cut(img):
    """RGBA crop; background that touches the border becomes transparent."""
    rgb = np.asarray(img.convert('RGB')).astype(int)
    h, w, _ = rgb.shape
    flat = rgb.reshape(-1, 3)
    packed = (flat[:, 0] << 16) | (flat[:, 1] << 8) | flat[:, 2]
    vals, counts = np.unique(packed, return_counts=True)
    mode = int(vals[counts.argmax()])
    plate = np.array([(mode >> 16) & 255, (mode >> 8) & 255, mode & 255], float)
    plate_like = np.abs(rgb - plate).max(axis=2) <= 22.0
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
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and plate_like[ny, nx]:
                if np.abs(rgb[ny, nx] - here).max() <= 4.0:
                    seen[ny, nx] = True; q.append((ny, nx))
    grow = np.zeros_like(seen)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        grow |= np.roll(seen, (dy, dx), (0, 1))
    alpha = np.where(seen, 0, 255).astype(np.uint8)
    alpha = np.where(grow & ~seen, 170, alpha).astype(np.uint8)
    return Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha]), 'RGBA')


def despeckle(spr, min_px=90):
    """Drop specks left by the sheet's frame numbers; the figure is one blob."""
    a = np.asarray(spr).copy()
    alpha = a[..., 3] > 40
    h, w = alpha.shape
    lab = np.zeros((h, w), np.int32); keep = np.zeros((h, w), bool); cur = 0
    for sy in range(h):
        for sx in range(w):
            if not alpha[sy, sx] or lab[sy, sx]:
                continue
            cur += 1
            q = deque([(sy, sx)]); lab[sy, sx] = cur; members = []
            while q:
                y, x = q.popleft(); members.append((y, x))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < h and 0 <= nx < w and alpha[ny, nx] and not lab[ny, nx]:
                        lab[ny, nx] = cur; q.append((ny, nx))
            if len(members) >= min_px:
                for y, x in members:
                    keep[y, x] = True
    a[..., 3] = np.where(keep, a[..., 3], 0).astype(np.uint8)
    return Image.fromarray(a, 'RGBA')


def frame_boxes(img, band):
    """Split one strip row into per-frame x spans."""
    y0, y1 = band[0]; x0, x1 = band[1]
    rgb = np.asarray(img.convert('RGB')).astype(int)
    fg = rgb.max(axis=2) > 48
    m = fg[y0:y1, x0:x1]
    cols = np.where(m.sum(axis=0) > 0)[0]
    runs, prev = [], None
    for x in cols:
        if prev is None or x - prev > 5:
            runs.append([int(x + x0), int(x + x0)])
        else:
            runs[-1][1] = int(x + x0)
        prev = x
    return [r for r in runs if r[1] - r[0] >= 12]


def largest_blob(mask):
    """Bounding box of the biggest connected region in a bool mask."""
    h, w = mask.shape
    seen = np.zeros((h, w), bool)
    best = None; best_n = 0
    for sy in range(h):
        for sx in range(w):
            if not mask[sy, sx] or seen[sy, sx]:
                continue
            st = [(sy, sx)]; seen[sy, sx] = True; n = 0
            y0 = y1 = sy; x0 = x1 = sx
            while st:
                y, x = st.pop(); n += 1
                if y < y0: y0 = y
                if y > y1: y1 = y
                if x < x0: x0 = x
                if x > x1: x1 = x
                for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                    ny, nx = y+dy, x+dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; st.append((ny, nx))
            if n > best_n:
                best_n = n; best = (x0, y0, x1 + 1, y1 + 1)
    return best


def build(name, spec):
    """Cut one strip into frames at its measured column centres.

    A fixed column is used rather than blob-picking: the sheet's frames overlap
    badly -- one frame's rifle crosses the next frame's boot -- so connected
    components merge, and picking the "largest blob" instead latched onto the
    rifle and cropped the body out.

    What counts as "Marco" comes from cut()'s background removal, not from a
    colour threshold. His trousers are the same near-black as the sheet's
    backdrop, so any "is it bright enough" test ate him at the waist and the
    idle cells came out as half a character.
    """
    rows, c0, c1 = spec
    img = Image.open(SHEET)
    # Paint the numbered pills out before measuring anything.
    img = np.array(img.convert('RGB'))
    for by0, by1 in BADGE_ROWS:
        img[by0:by1, :] = img[by0:by1, 0:1, :]
    img = Image.fromarray(img)
    frames = []
    # Each row of the strip is its own set of drawings: row 1 continues the cycle
    # where row 0 stopped. They must be cropped as separate groups -- sharing one
    # bottom edge across both rows stretched every cell to the height of the gap
    # between them.
    for row_i, (y0, y1) in enumerate(rows):
        out = []
        for cx in (c0 if row_i == 0 else c1):
            x0, x1 = int(round(cx - HALF_W)), int(round(cx + HALF_W))
            x0, x1 = max(0, x0), min(X_LIMIT, x1)
            if x1 <= x0:
                continue
            # Background-remove the window first, then trust the alpha.
            cutw = np.asarray(cut(img.crop((x0, y0, x1, y1))))[..., 3] > 40
            if not cutw.any():
                continue
            # Keep the tallest run of consecutive occupied rows: that is the
            # figure. A caption word or a badge that drifted into the window
            # sits apart from it and is dropped here.
            occupied = cutw.any(axis=1)
            best = (0, 0); start = None
            for yy in range(len(occupied) + 1):
                on = yy < len(occupied) and occupied[yy]
                if on and start is None:
                    start = yy
                elif not on and start is not None:
                    if yy - start > best[1] - best[0]:
                        best = (start, yy)
                    start = None
            by0, by1 = best
            if by1 <= by0:
                continue
            m2 = cutw[by0:by1]
            xs2 = np.where(m2.any(axis=0))[0]
            out.append(dict(bx0=x0 + int(xs2.min()), bx1=x0 + int(xs2.max()) + 1,
                            by0=y0 + by0, by1=y0 + by1, cx=float(cx), img=img))
        if not out:
            continue
        # One horizontal half-width for every frame in this row, from whichever
        # frame reaches furthest either way from its column centre. Cropping each
        # frame to its own box and re-centring made the figure jump left and right
        # as the rifle swung -- that was the flicker.
        hw = max(max(o['cx'] - o['bx0'], o['bx1'] - o['cx']) for o in out)
        # ...and one bottom edge, so he does not bob up and down either.
        bottom = max(o['by1'] for o in out)
        for o in out:
            left = int(round(o['cx'] - hw)); right = int(round(o['cx'] + hw))
            frames.append(despeckle(cut(img.crop((left, o['by0'], right, bottom))),
                                    min_px=200))
    return frames


def main():
    meta = dict(cellW=0, cellH=0, cols=COLS, clips={})
    for name, spec in STRIPS.items():
        spr = [s for s in build(name, spec) if s is not None]
        if not spr:
            print(f'{name}: no frames found'); continue
        # Align every frame on its own sole, measured relative to the strip's
        # band bottom: each sprite was trimmed tight, so its last row IS the
        # sole. Placing them all at the cell bottom keeps the feet planted and
        # stops a taller frame from bobbing him up.
        soles = []
        for s in spr:
            a = np.asarray(s); rows_ = np.where((a[..., 3] > 40).any(axis=1))[0]
            soles.append(int(rows_.max()) + 1 if len(rows_) else s.size[1])
        widest = max(s.size[0] for s in spr)
        cw = round(widest * SCALE) + 8
        # Cell height from the TALLEST frame: the shoot strip grows a raised
        # rifle overhead, and sizing to the sole line clipped it.
        ch = round(max(s.size[1] for s in spr) * SCALE) + 8
        rows = (len(spr) + COLS - 1) // COLS
        atlas = Image.new('RGBA', (COLS * cw, rows * ch), (0, 0, 0, 0))
        for i, s in enumerate(spr):
            nw, nh = round(s.size[0] * SCALE), round(s.size[1] * SCALE)
            r = s.resize((nw, nh), Image.LANCZOS) if (nw, nh) != s.size else s
            # centre horizontally on the figure, sole on the cell's bottom pad
            ax = (i % COLS) * cw + round(cw / 2 - nw / 2)
            # Trimmed frames end on the sole, so the sole row in the cell is
            # exactly this -- exported below so the painter can plant the feet
            # on it instead of guessing a pad.
            ay = (i // COLS) * ch + round(ch - 4 - nh)
            atlas.paste(r, (max(0, ax), max(0, ay)), r)
        atlas.save(OUT / f'hero-{name}.webp', 'WEBP', quality=92, method=6)
        flat = Image.new('RGB', atlas.size, (236, 226, 206)); flat.paste(atlas, (0, 0), atlas)
        flat.save(ART / f'hero-{name}-atlas.png')
        meta['clips'][name] = dict(frames=len(spr), w=cw, h=ch, rows=rows,
                                   sole=ch - 5)
        meta['cellW'] = max(meta['cellW'], cw); meta['cellH'] = max(meta['cellH'], ch)
        print(f'{name}: {len(spr)} frames  cell {cw}x{ch}  atlas {atlas.size}')
    (OUT / 'hero-art.json').write_text(json.dumps(meta))
    print('meta', meta)


if __name__ == '__main__':
    main()
