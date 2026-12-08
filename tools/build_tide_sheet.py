"""Unpack the 48-frame tide animation into one lossless sprite sheet.

opt2: the game now draws the tide into the merged backdrop canvas (soft-light,
12%) a few times per second instead of the compositor blending an animated
<img> over the whole screen on every refresh. Canvas code cannot pick frames
from an animated image reliably, so the frames are laid out 8 x 6 here. Every
frame is the fully composited animation frame, stored losslessly.

usage: python3 tools/build_tide_sheet.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'web/assets/tide.webp'
OUT = ROOT / 'web/assets/tide-sheet.webp'
COLS, ROWS = 8, 6

anim = Image.open(SRC)
frames = [f.convert('RGBA').copy() for f in ImageSequence.Iterator(anim)]
assert len(frames) == COLS * ROWS, len(frames)
w, h = frames[0].size
sheet = Image.new('RGBA', (w * COLS, h * ROWS), (0, 0, 0, 0))
for i, f in enumerate(frames):
    sheet.paste(f, ((i % COLS) * w, (i // COLS) * h))
sheet.save(OUT, 'WEBP', quality=90, alpha_quality=100, method=6, exact=True)
back = np.asarray(Image.open(OUT).convert('RGBA'), dtype=np.int16)
ref = np.asarray(sheet, dtype=np.int16)
err = np.abs(back - ref).mean(axis=(0, 1))
assert err.max() < 3 and np.array_equal(back[..., 3], ref[..., 3]), err
print(OUT, sheet.size, OUT.stat().st_size, 'bytes; mean channel error', err.round(2))
