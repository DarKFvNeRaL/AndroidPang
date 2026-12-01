"""Prepare current v1 character atlases and approximate 2.5D material maps.

The supplied walk and provisional matched-pose sheets are independent source
inputs. Runtime cells retain exact visible pixels; companion normal/occlusion
maps are inferred approximations. Flow is neutral so poses remain discrete.
Requires Pillow, NumPy and opencv-python-headless.
"""
import argparse
import io
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MATCHED = ROOT / 'art/energy-character/matched-walk'
CHARACTER_MATCH = ROOT / 'art/energy-character/character-match'
WEB = ROOT / 'web'
CHARACTER_STATES = {f'matched-{name}': name for name in
                    ('idle', 'shoot-up', 'shoot-diagonal', 'climb', 'descend',
                     'ladder-mid', 'turn-front', 'turn-back', 'raise-both')}


def webp(image):
    out = io.BytesIO()
    image.save(out, 'WEBP', lossless=True, method=4)
    return out.getvalue()


def material_map(frame):
    """Estimate shallow normals and contact occlusion from one visible cell."""
    rgba = np.asarray(frame.convert('RGBA'))
    rgb = rgba[:, :, :3].astype(np.float32) / 255.0
    alpha = rgba[:, :, 3].astype(np.float32) / 255.0
    mask = (alpha > 0.08).astype(np.uint8)
    distance = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    # Round the outer silhouette and use soft tonal changes as very shallow
    # folds. Gradients never claim to recover the true painted geometry.
    edge = np.minimum(distance / 10.0, 1.0)
    luminance = rgb @ np.array([.2126, .7152, .0722], np.float32)
    tone = cv2.GaussianBlur(luminance * alpha, (0, 0), 1.25)
    height = cv2.GaussianBlur(2.4 * edge + .8 * tone, (0, 0), .8)
    dx = cv2.Sobel(height, cv2.CV_32F, 1, 0, ksize=3) / 8.0
    dy = cv2.Sobel(height, cv2.CV_32F, 0, 1, ksize=3) / 8.0
    nx, ny = -2.5 * dx, 2.5 * dy  # image y points down, tangent y up
    magnitude = np.sqrt(nx*nx + ny*ny + 1.0)
    nx, ny = nx / magnitude, ny / magnitude
    # The painted artwork already has some creases/shadows; this adds only a
    # modest, static edge-occlusion term, not screen-space AO on the world.
    ao = .82 + .18 * np.minimum(distance / 5.0, 1.0)
    packed = np.empty((*mask.shape, 3), dtype=np.uint8)
    packed[:, :, 0] = np.rint((nx * .5 + .5) * 255).clip(0, 255)
    packed[:, :, 1] = np.rint((ny * .5 + .5) * 255).clip(0, 255)
    packed[:, :, 2] = np.rint(ao * 255).clip(0, 255)
    packed[mask == 0] = (128, 128, 255)
    return Image.fromarray(packed, 'RGB')


def boot_points(frame, data):
    """Approximate boot soles for the local speed effect, not collision data."""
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


def assets():
    matched = json.loads((MATCHED / 'metadata.json').read_text(encoding='utf-8'))
    character = json.loads((CHARACTER_MATCH / 'metadata.json').read_text(encoding='utf-8'))
    result = {'cell': [384, 640], 'pivot': [192, 590], 'columns': 4,
              'fps': 24, 'states': {}}
    sources = [('walk-matched', MATCHED, matched['animations']['Walk_Matched'])]
    sources += [(key, CHARACTER_MATCH, character['animations'][name])
                for key, name in CHARACTER_STATES.items()]
    for key, root, src in sources:
        with Image.open(root / src['file']) as image:
            sheet = image.convert('RGBA')
        frames = []
        for i in range(src['frameCount']):
            x, y = (i % 4) * 384, (i // 4) * 640
            frames.append(sheet.crop((x, y, x + 384, y + 640)))
        boxes = [frame.getchannel('A').getbbox() for frame in frames]
        x0 = max(0, min(b[0] for b in boxes) - 2)
        y0 = max(0, min(b[1] for b in boxes) - 2)
        x1 = min(384, max(b[2] for b in boxes) + 2)
        y1 = min(640, max(b[3] for b in boxes) + 2)
        w, h = x1 - x0, y1 - y0
        mw, mh = (w+1)//2, (h+1)//2
        columns = 4 if len(frames) > 1 else 1
        rows = (len(frames)+3)//4 if len(frames) > 1 else 1
        color = Image.new('RGBA', (columns*w, rows*h))
        packed = Image.new('RGB', (columns*mw, rows*mh), (128, 128, 255))
        motion = Image.new('RGB', (columns*mw, rows*mh), (128, 128, 255))
        crops = [frame.crop((x0, y0, x1, y1)) for frame in frames]
        for i, crop in enumerate(crops):
            xy = ((i % 4)*w, (i // 4)*h)
            map_xy = ((i % 4)*mw, (i // 4)*mh)
            color.paste(crop, xy)
            packed.paste(material_map(crop).resize((mw, mh), Image.Resampling.BOX), map_xy)
            # Neutral flow preserves the supplied walk and matched-pose art.
        color_name = f'hero-energy-{key}.webp'
        normal_name = f'hero-energy-{key}-material.webp'
        flow_name = f'hero-energy-{key}-flow.webp'
        yield WEB / 'assets' / color_name, webp(color)
        yield WEB / 'assets' / normal_name, webp(packed)
        yield WEB / 'assets' / flow_name, webp(motion)
        result['states'][key] = {
            'file': 'assets/' + color_name,
            'material': 'assets/' + normal_name,
            'flow': 'assets/' + flow_name,
            'crop': [x0, y0, w, h],
            'mapCell': [mw, mh],
            'frameCount': src['frameCount'],
            'loop': src['loop'],
            'rootMotionPerCycle': src['rootMotionPerCycle'],
            'frameData': [{**data, 'boots': boot_points(frame, data)}
                          for frame, data in zip(frames, src['frameData'])],
        }
        if 'cadenceDistancePerCycle' in src:
            result['states'][key]['cadenceDistancePerCycle'] = src['cadenceDistancePerCycle']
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
