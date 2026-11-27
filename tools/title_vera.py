"""Bake Vera's animated title medallion.

Usage: PYTHONPATH=tools python3 tools/title_vera.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

from title_motion import (FRAMES, key_green, ink_character, motion_layer,
                          plate_frames, save_loop)
from title_plate import S, plate_and_ribbon

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'web/assets'
SRC = ROOT / 'art/title-heroes/vera-sculpt.png'

ART = 840
PASTE = (112, 35)


def main():
    art = ink_character(key_green(SRC, ART))

    # Preserve Vera's existing warm palette.
    a = np.asarray(art, dtype=float)
    rgb = a[..., :3]
    rgb[..., 0] = np.clip(rgb[..., 0] * 1.045 + 3, 0, 255)
    rgb[..., 2] = np.clip(rgb[..., 2] * 0.955, 0, 255)
    art = Image.fromarray(a.astype('uint8'), 'RGBA')

    plate, front = plate_and_ribbon()
    frames = plate_frames(art, plate, front, PASTE)

    save_loop(frames, ASSETS / 'title-vera', ASSETS / 'title-vera-still')
    print(ASSETS / 'title-vera.webp', frames[0].size, 'frames', len(frames))


if __name__ == '__main__':
    main()
