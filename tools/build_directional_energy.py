"""Build new walking and two-hand shooting sheets without touching the approved study.

The older idle/shoot/ladder sheets and their metadata remain unchanged. The
walk is a longer, distance-driven step; the two-hand drawing was prepared
separately from the user's pose reference and contains no baked energy beam.
Requires Pillow, NumPy and opencv-python-headless.
"""
from __future__ import annotations

import json
from pathlib import Path
import sys

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'art/energy-character/directional-motion'
sys.path.insert(0, str(ROOT / 'research/energy-animation'))
import build_study as rig

# 4 * this source-space half-stride * .36 rig scale is the source-cell
# distance covered in a complete step cycle. The game applies heroUnit once.
WALK_HALF_STRIDE = 240
WALK_SCALE = .36
DOUBLE_ROOT = (400, 1240)
DOUBLE_SCALE = .60
DOUBLE_PALM = (417, 435)  # midpoint of the two open palms in the source


def save_sheet(name, frames):
    sheet = Image.new('RGBA', (rig.CELL_W * rig.COLS, rig.CELL_H * 6))
    for i, frame in enumerate(frames):
        sheet.alpha_composite(frame, ((i % rig.COLS) * rig.CELL_W,
                                      (i // rig.COLS) * rig.CELL_H))
    sheet.save(OUTPUT / name, 'WEBP', lossless=True, method=4)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    inputs = rig.side_inputs()
    walk, contacts = zip(*(rig.side_frame(i / rig.FRAMES, inputs, WALK_HALF_STRIDE)
                           for i in range(rig.FRAMES)))
    source = rig.key('shoot-up-both-hands.png')
    both, palms = zip(*(rig.full_pose_frame(source, i / rig.FRAMES, DOUBLE_ROOT,
                                             DOUBLE_SCALE, 'shot', DOUBLE_PALM)
                        for i in range(rig.FRAMES)))
    save_sheet('walk-refined.webp', walk)
    save_sheet('shoot-up-both.webp', both)
    common = {'frameCount': rig.FRAMES, 'fps': rig.FPS, 'columns': rig.COLS}
    meta = {
        'version': 1,
        'cell': {'width': rig.CELL_W, 'height': rig.CELL_H},
        'anchor': {'x': rig.CX, 'y': rig.GROUND},
        'notes': [
            'Separate from the approved animation-pack; the existing sheets and metadata are not modified.',
            'Foot contacts and two-hand palm center are approximate art landmarks, not anatomical tracking.',
            'Energy effects remain separate from the artwork.',
        ],
        'animations': {
            'Walk_Refined': {
                **common, 'file': 'walk-refined.webp', 'loop': True,
                'rootMotionPerCycle': [4 * WALK_HALF_STRIDE * WALK_SCALE, 0],
                'frameData': [{'contacts': {'footA': c[0], 'footB': c[1]}} for c in contacts],
            },
            'Shoot_Up_Both': {
                **common, 'file': 'shoot-up-both.webp', 'loop': False,
                'rootMotionPerCycle': [0, 0], 'effectDirection': [0, -1],
                'frameData': [{'palm': p} for p in palms],
            },
        },
    }
    (OUTPUT / 'metadata.json').write_text(json.dumps(meta, indent=2) + '\n', encoding='utf-8')
    print(f'Wrote separate sheets and metadata to {OUTPUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
