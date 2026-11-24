"""Bake Vera's title medallion with live motion, from the same builder as Marcos.

Marcos' badge animates: a 64-frame loop with a body bob, a head counter-move and
a rocking medal. Vera shipped as a single still frame, so on the title screen she
stood frozen while Marcos waved -- which is precisely what the debug video shows.

The motion here is Marcos' own, not an approximation of it. `tools/title_plate.py`
supplies the plate and ribbon, `tools/title_mascot_ink.py` the linework, and
`tools/title_motion.py` extracts the animation from his baked 64-frame sprite and
samples it for her. The two loops therefore share one phase, one bob amplitude,
one salute-sway curve and one sparkle schedule, so they breathe together instead
of drifting against each other.

Her palette is biased 4% away from his toward red. Both characters are painted
warm, and identical warm faces next to each other read as a rendering mistake.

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

ART = 840              # the hero's art size; the pair must match
PASTE = (112, 35)      # the hero's paste offset


def main():
    art = ink_character(key_green(SRC, ART))

    # Warm bias away from Marcos. Small enough to stay on-model, large enough
    # that the two portraits do not read as the same face recoloured.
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
