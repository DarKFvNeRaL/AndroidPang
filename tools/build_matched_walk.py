"""Fit the user's 24 matched-character walk drawings to the energy-player pivot.

The supplied transparent atlas is left-facing. This makes an independent
right-facing runtime sheet by uniformly scaling/mirroring whole drawings, not
warping or rebuilding their legs. Source art and all older sheets remain intact.
Requires Pillow, NumPy and opencv-python-headless.
"""
from __future__ import annotations

import argparse
import io
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art/energy-character/reference/matched-walk/walk_24_frames_transparent_atlas.png'
OUTPUT = ROOT / 'art/energy-character/matched-walk'
CELL_W, CELL_H, FLOOR, CENTER = 384, 640, 590, 192
SCALE, SOURCE_CENTER = 1.70, 110
# Twice the previous 374.4 source-cell units: the same player speed advances
# the 24-frame animation at half the former rate. The art itself is in-place;
# this is cadence distance, not a claim of perfect world-space foot locking.
CADENCE_DISTANCE = 748.8


def cleaned(frame):
    rgba = np.asarray(frame.convert('RGBA')).copy()
    # The supplied transparent atlas still contains chroma-green backdrop in
    # some holes (notably between the boots in frame 4), including opaque
    # pixels connected to the outline. Remove that color before finding the
    # silhouette and soften its antialiased edges. This character has no green
    # costume parts; red, blue, yellow, skin and neutral colors are untouched.
    rgb = rgba[:, :, :3].astype(np.int16)
    green_excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
    key = np.clip((green_excess.astype(np.float32) - 12) / 40, 0, 1)
    rgba[:, :, 3] = np.rint(rgba[:, :, 3] * (1-key)).astype('uint8')
    rgb[:, :, 1] = np.minimum(rgb[:, :, 1], np.maximum(rgb[:, :, 0], rgb[:, :, 2]) + 8)
    rgba[:, :, :3] = np.clip(rgb, 0, 255).astype('uint8')
    alpha = rgba[:, :, 3]
    # Discard isolated backdrop specks while retaining the antialiased border
    # of the complete character. The supplied silhouette is one component.
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 32).astype('uint8'), 8)
    if count < 2:
        raise ValueError('Empty matched walk frame')
    largest = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    if any(area > 20 for i, area in enumerate(stats[:, cv2.CC_STAT_AREA]) if i not in (0, largest)):
        raise ValueError('Unexpected detached part in matched walk frame')
    keep = cv2.dilate((labels == largest).astype('uint8'), np.ones((3, 3), np.uint8))
    rgba[:, :, 3] *= keep
    return rgba


def boot_centers(rgba, bottom):
    """Estimate yellow sole centers for the existing optional flame effect."""
    red, green, blue, alpha = [rgba[:, :, c].astype(np.int16) for c in range(4)]
    yy = np.indices(alpha.shape)[0]
    yellow = ((red > 130) & (green > 70) & (blue < 115) &
              (red > green*1.08) & (alpha > 128) & (yy > bottom-50))
    mask = cv2.morphologyEx(yellow.astype('uint8'), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    count, labels, stats, centroids = cv2.connectedComponentsWithStats(mask, 8)
    components = []
    for i in range(1, count):
        if stats[i, cv2.CC_STAT_AREA] < 80:
            continue
        x, y, w, h, area = stats[i]
        # The painted yellow border is a few pixels above the shoe's sole.
        components.append((int(area), float(centroids[i][0]), min(bottom, int(y+h+3))))
    components.sort(reverse=True)
    if not components:
        raise ValueError('Could not find a shoe in matched walk frame')
    # Overlapping profile boots can be a single painted silhouette. Both fire
    # origins then coincide, rather than inventing a second foot in empty air.
    if len(components) == 1:
        components.append(components[0])
    return [(x, y) for _, x, y in components[:2]]


def registration_shifts(boots):
    """Reduce estimated sole drift with small, smooth whole-body offsets.

    A profile can hide one shoe, so pair only near-floor landmarks whose motion
    is plausible for a planted shoe. Regularization favors a steady torso and
    keeps shifts below eight cell pixels (less than one world unit). These are
    approximate landmarks, not a promise of exact planting at the longer stride.
    """
    count = len(boots)
    cadence = CADENCE_DISTANCE / count
    matrix = np.eye(count, dtype=np.float64)
    target = np.zeros(count, dtype=np.float64)
    for i in range(count):
        j = (i + 1) % count
        matches = []
        for a in boots[i]:
            for b in boots[j]:
                dx, dy = b[0]-a[0], b[1]-a[1]
                if min(a[1], b[1]) >= FLOOR-12 and abs(dy) < 9 and -55 <= dx <= 10:
                    matches.append((abs(dx+cadence)+abs(dy)*.5, dx))
        weight = 1 if matches else 0
        # Fit the selected sole motion while preferring small, smooth offsets.
        smooth = 2
        matrix[i, i] += weight+smooth; matrix[j, j] += weight+smooth
        matrix[i, j] -= weight+smooth; matrix[j, i] -= weight+smooth
        if matches:
            desired = -cadence-min(matches)[1]
            target[i] -= desired; target[j] += desired
    return np.clip(np.linalg.solve(matrix, target), -8, 8)


def build():
    source = Image.open(SOURCE).convert('RGBA')
    prepared, landmarks = [], []
    for i in range(24):
        row, col = divmod(i, 6)
        # The supplied atlas is 1317 x 1194; individual columns/rows differ by
        # a pixel. Round each boundary rather than assuming a divisible grid.
        bounds = (round(col*source.width/6), round(row*source.height/4),
                  round((col+1)*source.width/6), round((row+1)*source.height/4))
        rgba = cleaned(source.crop(bounds))
        ys, _ = np.where(rgba[:, :, 3] > 128)
        bottom = int(ys.max())
        points = [[CENTER-SCALE*(x-SOURCE_CENTER), FLOOR+SCALE*(y-bottom-1)]
                  for x, y in boot_centers(rgba, bottom)]
        prepared.append((rgba, bottom)); landmarks.append(points)
    shifts = registration_shifts(landmarks)
    sheet = Image.new('RGBA', (CELL_W*4, CELL_H*6))
    frames = []
    for i, ((rgba, bottom), points, shift) in enumerate(zip(prepared, landmarks, shifts)):
        # Premultiply before sampling to avoid black/green fringes. Only a
        # whole-pose uniform scale, mirror and translation are applied.
        pixels = rgba.astype(np.float32)
        pixels[:, :, :3] *= pixels[:, :, 3:4] / 255
        matrix = np.float32([[-SCALE, 0, CENTER + SCALE*SOURCE_CENTER + shift],
                             [0, SCALE, FLOOR - SCALE*(bottom+1)]])
        transformed = cv2.warpAffine(pixels, matrix, (CELL_W, CELL_H),
                                     flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
        a = transformed[:, :, 3:4]
        rgb = np.where(a > 0, transformed[:, :, :3]*255/np.maximum(a, 1), 0)
        result = Image.fromarray(np.concatenate((rgb.clip(0, 255), a), axis=2).astype('uint8'), 'RGBA')
        sheet.alpha_composite(result, ((i % 4)*CELL_W, (i // 4)*CELL_H))
        points = [[round(x+shift, 2), round(y, 2)] for x, y in points]
        frames.append({'sourceFrame': i+1, 'boots': points, 'sourceFloor': bottom,
                       'registrationShift': round(float(shift), 2)})
    buffer = io.BytesIO(); sheet.save(buffer, 'WEBP', lossless=True, method=4)
    meta = {
        'version': 1, 'cell': {'width': CELL_W, 'height': CELL_H},
        'anchor': {'x': CENTER, 'y': FLOOR},
        'notes': [
            '24 user-supplied 2D drawings, uniformly fitted and mirrored; no mesh deformation.',
            'Small smooth whole-body shifts reduce estimated planted-foot drift.',
            'Source 4x versions are upscaled; native transparent atlas is preserved in reference/matched-walk.',
            'Cadence distance is a playback setting, not tracked skeletal root motion.',
            'Foot and flame landmarks are estimates; perfect planting is not claimed.',
        ],
        'animations': {'Walk_Matched': {
            'file': 'walk-matched.webp', 'frameCount': 24, 'fps': 24, 'columns': 4,
            'loop': True, 'rootMotionPerCycle': [0, 0],
            'cadenceDistancePerCycle': CADENCE_DISTANCE, 'frameData': frames,
        }},
    }
    return buffer.getvalue(), (json.dumps(meta, indent=2)+'\n').encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    image, meta = build()
    for path, data in ((OUTPUT/'walk-matched.webp', image), (OUTPUT/'metadata.json', meta)):
        if args.check:
            if not path.is_file() or path.read_bytes() != data:
                raise SystemExit(f'Matched walk differs from source: {path}')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            print(f'{path.relative_to(ROOT)}: {len(data):,} bytes')
    if args.check:
        print('Matched walk sheet and metadata match the preserved source.')


if __name__ == '__main__':
    main()
