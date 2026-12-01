"""Prepare current character atlases and approximate 2.5D material maps.

The supplied walk and provisional matched-pose sheets are independent source
inputs with 48 baked frames per cycle. Every recorded coordinate stays in the
logical 384 x 640 cell space and both emitted variants now share that density
(the game canvas is capped at Full HD, so higher-density cells only added
texture-upload, fill and decode cost): a 48-frame variant for Normal graphics
and a 24-frame `-low` variant for Low graphics and the software lighting
fallback. All atlases are lossless at this density. Companion
normal/occlusion maps are inferred approximations. Flow is neutral so poses
remain discrete.
Requires Pillow, NumPy and opencv-python-headless.
"""
import argparse
import io
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MATCHED = ROOT / 'art/energy-character/matched-walk'
CHARACTER_MATCH = ROOT / 'art/energy-character/character-match'
WEB = ROOT / 'web'
CELL_W, CELL_H = 384, 640  # logical cell space shared by all coordinates
CHARACTER_STATES = {f'matched-{name}': name for name in
                    # shoot-horizontal is intentionally not shipped: shooting is vertical-only
                    # (the diagonal bake doubles as the one-arm near-vertical shot).
                    ('idle', 'fall', 'shoot-up', 'shoot-diagonal',
                     'climb', 'descend', 'ladder-mid', 'turn-front', 'turn-back',
                     'raise-both', 'hatch')}


def webp(image, quality=None):
    """Lossless by default; at logical density every shipped atlas fits the
    size budget without lossy encoding. The quality path remains for any
    future higher-density experiment."""
    out = io.BytesIO()
    if quality is None:
        image.save(out, 'WEBP', lossless=True, method=4)
    else:
        image.save(out, 'WEBP', quality=quality, method=4, exact=True, alpha_quality=100)
    return out.getvalue()


def material_map(frame):
    """Estimate shallow normals and baked occlusion from one visible cell.

    Stronger relief than the first pass, plus a crevice term: darker painted
    recesses receive extra baked ambient occlusion. Gradients never claim to
    recover the true painted geometry.
    """
    rgba = np.asarray(frame.convert('RGBA'))
    rgb = rgba[:, :, :3].astype(np.float32) / 255.0
    alpha = rgba[:, :, 3].astype(np.float32) / 255.0
    mask = (alpha > 0.08).astype(np.uint8)
    distance = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    # Round the outer silhouette and use soft tonal changes as shallow folds.
    edge = np.minimum(distance / 12.0, 1.0)
    luminance = rgb @ np.array([.2126, .7152, .0722], np.float32)
    tone = cv2.GaussianBlur(luminance * alpha, (0, 0), 1.6)
    height = cv2.GaussianBlur(3.0 * edge + 1.3 * tone, (0, 0), 1.0)
    dx = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3) / 8.0
    dy = cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3) / 8.0
    nx, ny = -3.4 * dx, 3.4 * dy  # image y points down, tangent y up
    magnitude = np.sqrt(nx*nx + ny*ny + 1.0)
    nx, ny = nx / magnitude, ny / magnitude
    # Baked AO: a silhouette-contact term plus a painted-crevice term. The
    # artwork already shades its folds; this only deepens genuine recesses.
    wide = cv2.GaussianBlur(luminance * alpha, (0, 0), 6.0)
    cavity = np.clip((wide - luminance) * 2.2, 0, 1) * (alpha > .5)
    ao = (.72 + .28 * np.minimum(distance / 7.0, 1.0)) * (1 - .30 * cavity)
    packed = np.empty((*mask.shape, 3), dtype=np.uint8)
    packed[:, :, 0] = np.rint((nx * .5 + .5) * 255).clip(0, 255)
    packed[:, :, 1] = np.rint((ny * .5 + .5) * 255).clip(0, 255)
    packed[:, :, 2] = np.rint(ao * 255).clip(0, 255)
    packed[mask == 0] = (128, 128, 255)
    return Image.fromarray(packed, 'RGB')


def boot_points(frame, data):
    """Approximate boot soles for the local speed effect, not collision data.

    `frame` must be a logical-resolution (384 x 640) cell.
    """
    if 'boots' in data:
        return data['boots']
    contacts = data.get('contacts', {})
    pair = (('footA', 'footB') if 'footA' in contacts else
            ('leftFoot', 'rightFoot') if 'leftFoot' in contacts else None)
    if pair:
        return [contacts[key]['point'] for key in pair]
    alpha = np.asarray(frame.getchannel('A'))
    result = []
    for left, right in ((0, 192), (192, 384)):
        ys, xs = np.where(alpha[525:610, left:right] > 96)
        if len(xs):
            bottom = int(ys.max())
            near = ys >= bottom-16
            result.append([round(float(xs[near].mean())+left, 2), bottom+525])
        else:
            result.append([160 if left == 0 else 224, 590])
    return result


def pack_variant(key, frames, mats, columns, scale):
    """Pack already-cropped frames and their material maps into atlases."""
    w, h = frames[0].size
    mw, mh = mats[0].size
    rows = math.ceil(len(frames) / columns)
    color = Image.new('RGBA', (columns*w, rows*h))
    packed = Image.new('RGB', (columns*mw, rows*mh), (128, 128, 255))
    motion = Image.new('RGB', (columns*mw, rows*mh), (128, 128, 255))
    for i, (frame, mat) in enumerate(zip(frames, mats)):
        color.paste(frame, ((i % columns)*w, (i // columns)*h))
        packed.paste(mat, ((i % columns)*mw, (i // columns)*mh))
        # Neutral flow preserves the baked frames as discrete drawings.
    return color, packed, motion


def damp_walk_arms(frames, reduce=.2):
    """Reduce the authored walk arm swing by 20% (user-approved).

    The walk sheet is hand-authored art with no separable arm layer, so
    each frame is warped toward the cycle's per-pixel median pose along a
    Farneback optical-flow field, masked to the swinging-arm band (rows
    400-840 of the 768x1280 cell; legs and head are untouched). Pixels
    move `reduce` of the way to their median position, so any motion in
    the band - the forward and the backward arm alike - keeps exactly
    1-reduce of its amplitude. Approved from a before/after strip.
    """
    stack = np.stack([np.asarray(f, dtype=np.float32) for f in frames])
    median = np.median(stack, axis=0)
    gray = lambda a: cv2.cvtColor((a[..., :3]*(a[..., 3:4]/255)).astype(np.uint8),
                                  cv2.COLOR_RGB2GRAY)
    gm = gray(median)
    h, w = gm.shape
    band = np.zeros((h, w), np.float32); band[400:840, :] = 1
    band = cv2.GaussianBlur(band, (0, 0), 30)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    out = []
    for f in stack:
        flow = cv2.calcOpticalFlowFarneback(gray(f), gm, None, .5, 4, 41, 3, 7, 1.5, 0)
        diff = (np.abs(f-median).sum(axis=2) > 60).astype(np.float32)
        mask = np.clip(cv2.GaussianBlur(diff*band, (0, 0), 12)*1.6, 0, 1)
        warped = cv2.remap(f, xx+reduce*flow[..., 0]*mask, yy+reduce*flow[..., 1]*mask,
                           cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
        out.append(Image.fromarray(np.clip(warped, 0, 255).astype(np.uint8)))
    return out


def assets():
    matched = json.loads((MATCHED / 'metadata.json').read_text(encoding='utf-8'))
    character = json.loads((CHARACTER_MATCH / 'metadata.json').read_text(encoding='utf-8'))
    result = {'cell': [CELL_W, CELL_H], 'pivot': [192, 590], 'fps': 24, 'states': {}}
    sources = [('walk-matched', MATCHED, matched['animations']['Walk_Matched'],
                matched.get('resolution', 1))]
    sources += [(key, CHARACTER_MATCH, character['animations'][name],
                 character.get('resolution', 1))
                for key, name in CHARACTER_STATES.items()]
    for key, root, src, res in sources:
        with Image.open(root / src['file']) as image:
            sheet = image.convert('RGBA')
        count = src['frameCount']
        src_columns = src.get('columns', 4)
        pw, ph = CELL_W*res, CELL_H*res
        frames = []
        for i in range(count):
            x, y = (i % src_columns) * pw, (i // src_columns) * ph
            frames.append(sheet.crop((x, y, x + pw, y + ph)))
        if key == 'walk-matched':
            frames = damp_walk_arms(frames)
        boxes = [frame.getchannel('A').getbbox() for frame in frames]
        # Record the shared crop in logical units so both variants and all
        # runtime landmark math stay in one coordinate space.
        x0 = max(0, min(b[0] for b in boxes)//res - 2)
        y0 = max(0, min(b[1] for b in boxes)//res - 2)
        x1 = min(CELL_W, -(-max(b[2] for b in boxes)//res) + 2)
        y1 = min(CELL_H, -(-max(b[3] for b in boxes)//res) + 2)
        # Keep the crop span even: the shipped cells are half density, and an
        # integral pixel size per cell keeps every atlas column aligned.
        if (x1 - x0) % 2:
            if x1 < CELL_W: x1 += 1
            else: x0 -= 1
        if (y1 - y0) % 2:
            if y1 < CELL_H: y1 += 1
            else: y0 -= 1
        w, h = x1 - x0, y1 - y0
        crops = [frame.crop((x0*res, y0*res, x1*res, y1*res)) for frame in frames]
        def half(crop):
            # Lanczos ringing can smear 1-2 units of alpha to the crop border;
            # clamp that noise so the low cells keep a clean transparent rim.
            image = np.asarray(crop.resize((w, h), Image.Resampling.LANCZOS)).copy()
            image[:, :, 3][image[:, :, 3] <= 2] = 0
            # The outermost row/column belongs to the crop padding; the wider
            # Lanczos kernel can leave slightly stronger ghosts right at it.
            for band in (image[0, :, 3], image[-1, :, 3], image[:, 0, 3], image[:, -1, 3]):
                band[band <= 12] = 0
            image[image[:, :, 3] == 0] = 0
            return Image.fromarray(image, 'RGBA')
        logical = [half(crop) for crop in crops] if res > 1 else crops

        def shipped(crop):
            # Half-density shipped cell (720p-matched): the hero paints about
            # 140 px tall on a 720p buffer and ~210 px at the Full HD cap, so
            # half-density cells still keep comfortable sampling headroom.
            image = np.asarray(crop.resize((w//2, h//2), Image.Resampling.LANCZOS)).copy()
            image[:, :, 3][image[:, :, 3] <= 2] = 0
            for band in (image[0, :, 3], image[-1, :, 3], image[:, 0, 3], image[:, -1, 3]):
                band[band <= 12] = 0
            image[image[:, :, 3] == 0] = 0
            return Image.fromarray(image, 'RGBA')

        cells = [shipped(crop) for crop in crops]
        # Low variant: only the even (original-keyed) frames of a 48-frame
        # cycle. Stills and shorter sequences pass through unchanged.
        low_index = list(range(0, count, 2)) if count >= 48 else list(range(count))
        # User-approved 720p pass: both variants ship at half the logical
        # density (scale 0.5). Material maps are built from the logical cells
        # and land at the same pixel size as the shipped color cells, so the
        # shading detail survives the density drop. Smoothness lives in the
        # 48 baked frames, which the full variant keeps; `-low` keeps the 24
        # original keys.
        variants = [
            (key, cells,
             [material_map(l).resize((w//2, h//2), Image.Resampling.BOX)
              for l in logical],
             8 if count > 1 else 1, .5, list(range(count))),
            (f'{key}-low', [cells[i] for i in low_index],
             [material_map(logical[i]).resize((w//2, h//2), Image.Resampling.BOX)
              for i in low_index],
             4 if len(low_index) > 1 else 1, .5, low_index),
        ]
        frame_data = [{**data, 'boots': boot_points(logical[i], data)}
                      for i, data in enumerate(src['frameData'])]
        for name, cells, mats, columns, scale, indexes in variants:
            color, packed, motion = pack_variant(name, cells, mats, columns, scale)
            color_name = f'hero-energy-{name}.webp'
            normal_name = f'hero-energy-{name}-material.webp'
            flow_name = f'hero-energy-{name}-flow.webp'
            yield WEB / 'assets' / color_name, webp(color)
            yield WEB / 'assets' / normal_name, webp(packed)
            yield WEB / 'assets' / flow_name, webp(motion)
            entry = {
                'file': 'assets/' + color_name,
                'material': 'assets/' + normal_name,
                'flow': 'assets/' + flow_name,
                'crop': [x0, y0, w, h],
                'mapCell': list(mats[0].size),
                'frameCount': len(cells),
                'columns': columns,
                'scale': scale,
                'loop': src['loop'],
                'rootMotionPerCycle': src['rootMotionPerCycle'],
                'frameData': [frame_data[i] for i in indexes],
            }
            if 'cadenceDistancePerCycle' in src:
                entry['cadenceDistancePerCycle'] = src['cadenceDistancePerCycle']
            result['states'][name] = entry
    payload = json.dumps(result, separators=(',', ':'), ensure_ascii=False)
    script = ('/* Generated by tools/build_energy_assets.py; do not hand-edit. */\n'
              "'use strict';\nconst energyMeta = " + payload + ';\n')
    yield WEB / 'energy-motion-data.js', script.encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    mismatch = []
    for path, data in assets():
        if args.check:
            if not path.is_file() or path.read_bytes() != data:
                mismatch.append(str(path.relative_to(ROOT)))
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            print(f'{path.relative_to(ROOT)}: {len(data):,} bytes')
    if mismatch:
        parser.exit(1, 'Energy assets differ from their source: ' + ', '.join(mismatch) + '\n')
    if args.check:
        print('Energy runtime atlases and material maps match the current sources.')


if __name__ == '__main__':
    main()
