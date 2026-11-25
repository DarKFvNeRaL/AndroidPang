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
STRIPS = dict(
    #  first column centre, column pitch, [(row0 sprite y0, y1), (row1 y0, y1)]
    # Pitch is NOT constant across the sheet, so each strip carries its own
    # lattice, fitted to the sheet's own frame-number badges (which sit under
    # every frame's centre). A single guessed pitch drifted half a frame by the
    # last column and sliced his head off.
    # The y bands are the sprite-only extents measured per column; the badges sit
    # below them, so a taller band drags "1", "2", "3" into the atlas.
    run   = (264.0, 82.20, [(54, 120), (141, 204)]),
    idle  = (258.0, 83.70, [(397, 460), (480, 542)]),
    # Measured: the shoot strip's caption text runs to y=703 and the sprites
    # begin at y=711. Starting the band any higher drags the words "Rotate to
    # Back + Shoot Up" into the atlas.
    shoot = (330.0, 71.70, [(712, 800), (824, 892)]),
)
X_LIMIT = 1200      # the settings panel starts here; never sample past it

SCALE = 2.2          # 49px source -> ~108px cells, a clean downscale at gameplay size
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
    """Cut one strip into its 24 frames on the fitted column lattice.

    A fixed column is used rather than blob-picking: the sheet's frames overlap
    badly -- one frame's rifle crosses the next frame's boot -- so connected
    components merge, and picking the "largest blob" instead latched onto the
    rifle and cropped the body out.
    """
    start, pitch, rows = spec
    img = Image.open(SHEET)
    rgb = np.asarray(img.convert('RGB')).astype(int)
    # Marco is saturated red/blue/yellow. Using "is it bright at all" also
    # matched the sheet's white caption text and dragged words into the atlas;
    # requiring colour keeps the text out and never drops any of him.
    fg = rgb.max(axis=2) > 48
    sprite = (rgb.max(axis=2) > 48) & ((rgb.max(axis=2) - rgb.min(axis=2)) > 40)
    out = []
    for (y0, y1) in rows:
        for col in range(12):
            cx = start + pitch * col
            x0 = int(round(cx - pitch / 2)); x1 = int(round(cx + pitch / 2))
            x0, x1 = max(0, x0), min(X_LIMIT, x1)
            if x1 <= x0:
                continue
            m = sprite[y0:y1, x0:x1]
            xs = np.where(m.any(axis=0))[0]
            ys = np.where(m.any(axis=1))[0]
            if not len(xs) or not len(ys):
                continue
            # Anything separated from the sprite by a clear gap is sheet debris
            # (a caption word that happens to sit inside this column's window).
            # Keep only the band of rows that actually holds the figure, by
            # taking the tallest run of consecutive occupied rows.
            occupied = m.any(axis=1)
            best_run = (0, 0); run_start = None
            for yy in range(len(occupied) + 1):
                on = yy < len(occupied) and occupied[yy]
                if on and run_start is None:
                    run_start = yy
                elif not on and run_start is not None:
                    if yy - run_start > best_run[1] - best_run[0]:
                        best_run = (run_start, yy)
                    run_start = None
            by0, by1 = best_run
            if by1 <= by0:
                continue
            m2 = m[by0:by1]
            xs2 = np.where(m2.any(axis=0))[0]
            crop = img.crop((x0 + int(xs2.min()), y0 + by0,
                             x0 + int(xs2.max()) + 1, y0 + by1))
            out.append(despeckle(cut(crop), min_px=200))
    return out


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
        cw = round(widest * SCALE) + 14
        # Cell height from the TALLEST frame: the shoot strip grows a raised
        # rifle overhead, and sizing to the sole line clipped it.
        ch = round(max(s.size[1] for s in spr) * SCALE) + 16
        rows = (len(spr) + COLS - 1) // COLS
        atlas = Image.new('RGBA', (COLS * cw, rows * ch), (0, 0, 0, 0))
        for i, s in enumerate(spr):
            nw, nh = round(s.size[0] * SCALE), round(s.size[1] * SCALE)
            r = s.resize((nw, nh), Image.LANCZOS)
            # centre horizontally on the figure, sole on the cell's bottom pad
            ax = (i % COLS) * cw + round(cw / 2 - nw / 2)
            ay = (i // COLS) * ch + round(ch - 7 - nh)  # trimmed, so bottom row is the sole
            atlas.paste(r, (max(0, ax), max(0, ay)), r)
        atlas.save(OUT / f'hero-{name}.webp', 'WEBP', quality=92, method=6)
        flat = Image.new('RGB', atlas.size, (236, 226, 206)); flat.paste(atlas, (0, 0), atlas)
        flat.save(ART / f'hero-{name}-atlas.png')
        meta['clips'][name] = dict(frames=len(spr), w=cw, h=ch, rows=rows)
        meta['cellW'] = max(meta['cellW'], cw); meta['cellH'] = max(meta['cellH'], ch)
        print(f'{name}: {len(spr)} frames  cell {cw}x{ch}  atlas {atlas.size}')
    (OUT / 'hero-art.json').write_text(json.dumps(meta))
    print('meta', meta)


if __name__ == '__main__':
    main()
