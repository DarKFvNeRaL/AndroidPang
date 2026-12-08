"""Re-save the title-screen animations at the size they are actually shown.

PopAttackV3 shipped them far larger than displayed (Marcos/Vera 1080 px for a
~530 px medallion on a Galaxy S21, Kika 640 px / Yamcha 700 px tall for
~170 px), and the phone decodes every frame continuously. Frames, frame
order, timing (40 ms), looping and canvas aspect are unchanged; each frame is
composited by Pillow, resized with Lanczos (premultiplied) and re-encoded as
lossy WebP with alpha.

Targets are the largest on-screen size the CSS can give on phones/tablets
(see style.css .menu-mascot / .menu-dogs): >= 700 px medallions, >= 340 px
dogs.

Usage: python3 tools/resize_title_animations.py SRC_DIR [--out web/assets]
       SRC_DIR holds the full-size originals (e.g. a PopAttackV3 checkout).
"""
import argparse
import struct
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TARGETS = {
    'title-marcos-wave.webp': (720, 720),
    'title-vera.webp': (720, 720),
    'title-kika-wag.webp': (360, 360),
    'title-yamcha.webp': (244, 351),
}
QUALITY = 92
ALPHA_QUALITY = 100


def durations(path):
    data = path.read_bytes()
    i, out = 12, []
    while i < len(data):
        tag, size = data[i:i + 4], struct.unpack('<I', data[i + 4:i + 8])[0]
        if tag == b'ANMF':
            out.append(int.from_bytes(data[i + 8 + 12:i + 8 + 15], 'little'))
        i += 8 + size + (size & 1)
    return out


def resize_rgba(frame, size):
    a = np.asarray(frame.convert('RGBA')).astype(np.float32)
    alpha = a[..., 3:4] / 255
    pm = np.concatenate([a[..., :3] * alpha, a[..., 3:4]], -1)
    chans = [np.asarray(Image.fromarray(pm[..., c]).resize(size, Image.LANCZOS)) for c in range(4)]
    out = np.stack(chans, -1)
    al = np.clip(out[..., 3:4], 0, 255)
    rgb = np.where(al > 0, out[..., :3] * 255 / np.maximum(al, 1e-6), 0)
    return Image.fromarray(np.clip(np.concatenate([rgb, al], -1) + .5, 0, 255).astype(np.uint8), 'RGBA')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src', type=Path)
    ap.add_argument('--out', type=Path, default=ROOT / 'web' / 'assets')
    args = ap.parse_args()
    for name, size in TARGETS.items():
        src = args.src / name
        durs = durations(src)
        frames = []
        with Image.open(src) as im:
            assert im.n_frames == len(durs), (name, im.n_frames, len(durs))
            for k in range(im.n_frames):
                im.seek(k)
                frames.append(resize_rgba(im, size))
        out = args.out / name
        frames[0].save(out, 'WEBP', save_all=True, append_images=frames[1:], duration=durs, loop=0,
                       lossless=False, quality=QUALITY, alpha_quality=ALPHA_QUALITY, method=6,
                       background=(0, 0, 0, 0), minimize_size=True, allow_mixed=False)
        print(f'{name}: {src.stat().st_size:,} B -> {out.stat().st_size:,} B, '
              f'{Image.open(src).size} -> {size}, {len(frames)} frames, {sorted(set(durs))} ms')


if __name__ == '__main__':
    main()
