"""Fit the user's 24 matched-character walk drawings to the energy-player pivot.

The supplied transparent atlas is left-facing. This makes an independent
right-facing runtime sheet by uniformly scaling/mirroring whole drawings, not
warping or rebuilding their legs. The supplied walking source remains intact.

Cells render at double density (768 x 1280) while every recorded coordinate
stays in the logical 384 x 640 space. Between each pair of supplied drawings
one optical-flow in-between is baked, yielding a 48-frame cycle. In-betweens
are estimated morphs, not hand-drawn frames. Requires Pillow, NumPy and
opencv-python-headless.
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
# Logical cell space; RES doubles only the rendered pixel density.
CELL_W, CELL_H, FLOOR, CENTER, RES = 384, 640, 590, 192, 2
OUT_W, OUT_H = CELL_W * RES, CELL_H * RES
SCALE, SOURCE_CENTER = 1.70, 110
# Twice the previous 374.4 source-cell units: the same player speed advances
# the walk animation at half the former rate. The art itself is in-place;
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


def flow_between(a, b):
    """Dense motion between two premultiplied cells, at half working size."""
    small = lambda img: cv2.resize(
        cv2.cvtColor(img[:, :, :3].astype(np.uint8), cv2.COLOR_RGB2GRAY),
        (OUT_W//2, OUT_H//2), interpolation=cv2.INTER_AREA)
    flow = cv2.calcOpticalFlowFarneback(small(a), small(b), None,
                                        pyr_scale=.5, levels=4, winsize=21,
                                        iterations=3, poly_n=7, poly_sigma=1.5, flags=0)
    return cv2.resize(flow, (OUT_W, OUT_H), interpolation=cv2.INTER_LINEAR) * 2


def midpoint(a, b):
    """Symmetric optical-flow morph halfway between two premultiplied cells.

    This is a baked estimate; limbs with large rotation can soften slightly,
    which is why the supplied 24 originals remain on the even frames.
    """
    grid = np.dstack(np.meshgrid(np.arange(OUT_W, dtype=np.float32),
                                 np.arange(OUT_H, dtype=np.float32)))
    to_a = grid + .5*flow_between(b, a)   # positions in a for midpoint pixels
    to_b = grid + .5*flow_between(a, b)   # positions in b for midpoint pixels
    half_a = cv2.remap(a, to_a[:, :, 0], to_a[:, :, 1], cv2.INTER_LINEAR,
                       borderMode=cv2.BORDER_CONSTANT)
    half_b = cv2.remap(b, to_b[:, :, 0], to_b[:, :, 1], cv2.INTER_LINEAR,
                       borderMode=cv2.BORDER_CONSTANT)
    return (half_a.astype(np.float32) + half_b.astype(np.float32)) * .5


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
    # First fit all 24 supplied drawings into double-density cells.
    keys, key_data = [], []
    for i, ((rgba, bottom), points, shift) in enumerate(zip(prepared, landmarks, shifts)):
        # Premultiply before sampling to avoid black/green fringes. Only a
        # whole-pose uniform scale, mirror and translation are applied.
        pixels = rgba.astype(np.float32)
        pixels[:, :, :3] *= pixels[:, :, 3:4] / 255
        out_scale = SCALE * RES
        matrix = np.float32([[-out_scale, 0, (CENTER + shift)*RES + out_scale*SOURCE_CENTER],
                             [0, out_scale, FLOOR*RES - out_scale*(bottom+1)]])
        transformed = cv2.warpAffine(pixels, matrix, (OUT_W, OUT_H),
                                     flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
        keys.append(np.clip(transformed, 0, 255))
        points = [[round(x+shift, 2), round(y, 2)] for x, y in points]
        key_data.append({'sourceFrame': i+1, 'boots': points, 'sourceFloor': bottom,
                         'registrationShift': round(float(shift), 2)})
    # Then bake one estimated in-between after each original: 48 frames total.
    cells, frames = [], []
    for i in range(24):
        j = (i+1) % 24
        cells.append(keys[i])
        frames.append(key_data[i])
        cells.append(midpoint(keys[i], keys[j]))
        a, b = key_data[i]['boots'], key_data[j]['boots']
        frames.append({'sourceFrame': None, 'inBetweenOf': [i+1, j+1],
                       'boots': [[round((p[0]+q[0])/2, 2), round((p[1]+q[1])/2, 2)]
                                 for p, q in zip(a, b)]})
    sheet = Image.new('RGBA', (OUT_W*4, OUT_H*12))
    for i, cell in enumerate(cells):
        a = cell[:, :, 3:4]
        rgb = np.where(a > 0, cell[:, :, :3]*255/np.maximum(a, 1), 0)
        image = Image.fromarray(np.concatenate((rgb.clip(0, 255), a.clip(0, 255)),
                                               axis=2).astype('uint8'), 'RGBA')
        sheet.alpha_composite(image, ((i % 4)*OUT_W, (i // 4)*OUT_H))
    buffer = io.BytesIO(); sheet.save(buffer, 'WEBP', lossless=True, method=4)
    meta = {
        'version': 2, 'cell': {'width': CELL_W, 'height': CELL_H},
        'anchor': {'x': CENTER, 'y': FLOOR}, 'resolution': RES,
        'notes': [
            '24 user-supplied 2D drawings, uniformly fitted and mirrored; no mesh deformation.',
            'Cells render at double density; coordinates stay in logical 384x640 units.',
            'Odd frames are baked symmetric optical-flow in-betweens, not hand-drawn frames.',
            'Small smooth whole-body shifts reduce estimated planted-foot drift.',
            'Source 4x versions are upscaled; native transparent atlas is preserved in reference/matched-walk.',
            'Cadence distance is a playback setting, not tracked skeletal root motion.',
            'Foot and flame landmarks are estimates; perfect planting is not claimed.',
        ],
        'animations': {'Walk_Matched': {
            'file': 'walk-matched.webp', 'frameCount': 48, 'fps': 24, 'columns': 4,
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
