"""Build separate gait, close-hand shooting and speed-aura revisions.

The accepted animation pack and earlier directional sheets are inputs only.
The walk follows the supplied model-sheet's alternating planted/swing contacts,
but retains the existing 2D character and is distance-driven in the game.
Requires Pillow, NumPy and opencv-python-headless.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'art/energy-character/revision-motion'
OLD = ROOT / 'art/energy-character/directional-motion'
sys.path.insert(0, str(ROOT / 'research/energy-animation'))
import build_study as rig

HALF_STRIDE = 260
SCALE = .36


def walk_step(phase, stride, lift):
    """Plant against root travel; ease the lifted foot forward to the next contact."""
    p = phase % 1
    if p < .5:
        return stride - 4 * stride * p, 0., 0., True
    t = 2 * (p - .5)
    return (-stride + 2 * stride * rig.smooth(t),
            lift * math.sin(math.pi * t),
            .15 * math.sin(2 * math.pi * t), False)


def closer_hands(frame, center, factor):
    """Gently bring the final raised gloves together, fading at the forearms.

    Pixels are sampled in premultiplied alpha, so no green or dark halo is
    introduced. The midpoint of the palms, and therefore beam origin, is fixed.
    """
    rgba = np.asarray(frame, dtype=np.float32)
    alpha = rgba[:, :, 3:4] / 255.
    premul = np.concatenate((rgba[:, :, :3] * alpha, rgba[:, :, 3:4]), axis=2)
    yy, xx = np.mgrid[:rig.CELL_H, :rig.CELL_W].astype(np.float32)
    t = np.clip((190 - yy) / 50, 0, 1)
    t = t*t*(3-2*t)
    scale = 1 - (1-factor)*t
    source_x = center + (xx-center) / scale
    out = cv2.remap(premul, source_x.astype(np.float32), yy, cv2.INTER_LINEAR,
                    borderMode=cv2.BORDER_CONSTANT)
    a = out[:, :, 3:4]
    rgb = np.where(a > 0, out[:, :, :3]*255/np.maximum(a, 1), 0)
    return Image.fromarray(np.concatenate((rgb.clip(0, 255), a), axis=2).astype('uint8'), 'RGBA')


def sheet(frames, path):
    result = Image.new('RGBA', (rig.CELL_W*rig.COLS, rig.CELL_H*6))
    for i, frame in enumerate(frames):
        result.alpha_composite(frame, ((i % rig.COLS)*rig.CELL_W, (i // rig.COLS)*rig.CELL_H))
    result.save(path, 'WEBP', lossless=True, method=4)


def red_aura():
    image = Image.open(ROOT / 'web/assets/aura.webp').convert('RGBA')
    pixels = np.asarray(image, dtype=np.float32).copy()
    rgb = pixels[:, :, :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    chroma = hi-lo
    # Preserve luminous white highlights and alpha while changing the blue
    # plasma to red; this is a new icon, not a modification of the blue shield.
    pixels[:, :, 0] = hi
    pixels[:, :, 1] = lo + chroma*.10
    pixels[:, :, 2] = lo + chroma*.06
    Image.fromarray(pixels.clip(0, 255).astype('uint8'), 'RGBA').save(
        ROOT / 'web/assets/speed-aura-red.webp', 'WEBP', lossless=True, method=4)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    inputs = rig.side_inputs()
    walk, contacts = zip(*(rig.side_frame(i/rig.FRAMES, inputs, HALF_STRIDE,
                                         stepper=walk_step, lift=44, arm_sway=3.6)
                           for i in range(rig.FRAMES)))
    sheet(walk, OUT / 'walk-24.webp')
    old_meta = json.loads((OLD / 'metadata.json').read_text(encoding='utf-8'))['animations']['Shoot_Up_Both']
    with Image.open(OLD / 'shoot-up-both.webp') as source:
        source = source.convert('RGBA')
        both = [source.crop(((i%4)*384, (i//4)*640, (i%4+1)*384, (i//4+1)*640))
                for i in range(rig.FRAMES)]
    hand_width = 48.6
    frame_data = []
    for i, (frame, data) in enumerate(zip(both, old_meta['frameData'])):
        factor = .88 if i == 22 else .76 if i == 23 else 1.
        if factor != 1:
            both[i] = closer_hands(frame, data['palm'][0], factor)
        frame_data.append({**data, 'handSeparation': round(hand_width * factor, 2)})
    sheet(both, OUT / 'shoot-up-hands-closer.webp')
    common = {'frameCount': rig.FRAMES, 'fps': rig.FPS, 'columns': rig.COLS}
    metadata = {
        'version': 1, 'cell': {'width': 384, 'height': 640},
        'anchor': {'x': 192, 'y': 590},
        'notes': [
            'Separate revisions: accepted animation-pack and earlier directional-motion remain untouched.',
            'Gait references the supplied 24-frame model sheets but retains the painted 2D character.',
            'Plant landmarks and hand spacing are art estimates, not anatomical tracking.',
        ],
        'animations': {
            'Walk_24_Revision': {**common, 'file': 'walk-24.webp', 'loop': True,
                'rootMotionPerCycle': [4*HALF_STRIDE*SCALE, 0],
                'frameData': [{'contacts': {'footA': c[0], 'footB': c[1]}} for c in contacts]},
            'Shoot_Up_Revision': {**common, 'file': 'shoot-up-hands-closer.webp', 'loop': False,
                'rootMotionPerCycle': [0, 0], 'effectDirection': [0, -1], 'frameData': frame_data},
        },
    }
    (OUT / 'metadata.json').write_text(json.dumps(metadata, indent=2) + '\n', encoding='utf-8')
    red_aura()
    print('Built independent energy revisions in', OUT.relative_to(ROOT))


if __name__ == '__main__':
    main()
