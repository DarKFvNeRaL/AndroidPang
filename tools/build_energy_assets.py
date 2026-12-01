"""Prepare compact runtime atlases and approximate 2.5D material maps.

The reviewed study is the source of truth; it is never changed here. Each
runtime cell is cropped to a state-wide union so the exact pose pixels and
coordinates survive without decoding empty space on a phone. The companion
opaque RGB atlas packs tangent-space normal X/Y in R/G and a baked silhouette
occlusion factor in B. A separate RG motion field is used for single-image
interpolation between neighboring frames without ghosted crossfades. These
smooth data maps use half the source resolution in each dimension to limit
phone memory; the color art remains untouched at its original resolution. Both
maps are approximations inferred from 2D artwork, not a scanned 3D surface or a rig.
Four separately generated in-between key poses are fitted to the same pivot;
none replaces the approved idle or shooting frames. The key poses are a WIP,
not a fully authored or physically locked transition animation.
Requires Pillow, NumPy and opencv-python-headless.
"""
import argparse
import io
import json
from pathlib import Path
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
STUDY = ROOT / 'art/energy-character/animation-pack'
DIRECTIONAL = ROOT / 'art/energy-character/directional-motion'
REVISION = ROOT / 'art/energy-character/revision-motion'
MATCHED = ROOT / 'art/energy-character/matched-walk'
CHARACTER_MATCH = ROOT / 'art/energy-character/character-match'
WEB = ROOT / 'web'
STATES = {
    'idle': 'Idle',
    'walk': 'Walk_Right',
    'climb': 'Climb_Ladder',
    'descend': 'Descend_Ladder',
    'shoot': 'Shoot_Up',
    'shoot-diagonal': 'Shoot_Up_Right',
}
# New work is kept separate: the previously approved study files and metadata
# are neither rewritten nor repurposed by this runtime-atlas generator.
DIRECTIONAL_STATES = {'walk-refined': 'Walk_Refined', 'shoot-both': 'Shoot_Up_Both'}
REVISION_STATES = {'walk-revision': 'Walk_24_Revision', 'shoot-up-revision': 'Shoot_Up_Revision'}
# New pose approximations live in a separate pack; all accepted source sheets
# and earlier runtime atlas names remain unchanged as recoverable backups.
CHARACTER_STATES = {f'matched-{name}': name for name in
                    ('idle', 'shoot-up', 'shoot-diagonal', 'climb', 'descend',
                     'ladder-mid', 'turn-front', 'turn-back', 'raise-both')}
# Source poses are independent generated artwork. The first two are fitted to
# the reviewed standing height; the others share the original front/back rigs.
TRANSITIONS = {
    'turn-front': ('transition-front-threequarter.png', (393.5, 1398), 460/1284, None),
    'turn-back': ('transition-back-threequarter.png', (449, 1282), 460/1152, None),
    'attack-mid': ('transition-attack-mid.png', (360, 1385), .36, (565, 475)),
    'raise-diagonal': ('revision-shoot-diagonal-mid.png', (360, 1407), .36, (613, 219)),
    'raise-both': ('revision-shoot-up-mid.png', (728, 717), .782, (728, 241)),
    'ladder-mid': ('transition-ladder-mid.png', (360, 1250), .45, (535, 230)),
}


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


def flow_input(frame):
    rgba = np.asarray(frame, dtype=np.float32)
    alpha = rgba[:, :, 3:4] / 255.0
    rgb = (rgba[:, :, :3] * alpha + 120.0 * (1.0 - alpha)).astype(np.uint8)
    return cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)


def motion_map(current, following, solver):
    # Backward displacement at the destination pixel: in the shader sample the
    # current image at uv + fraction * displacement. Only a single image is
    # ever displayed, avoiding double silhouettes during the in-between.
    displacement = solver.calc(flow_input(following), flow_input(current), None)
    packed = np.empty((*displacement.shape[:2], 3), dtype=np.uint8)
    packed[:, :, :2] = np.rint(128 + np.clip(displacement, -31.75, 31.75) * 4).astype(np.uint8)
    packed[:, :, 2] = 255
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
    original = json.loads((STUDY / 'metadata.json').read_text(encoding='utf-8'))
    directional = json.loads((DIRECTIONAL / 'metadata.json').read_text(encoding='utf-8'))
    revision = json.loads((REVISION / 'metadata.json').read_text(encoding='utf-8'))
    matched = json.loads((MATCHED / 'metadata.json').read_text(encoding='utf-8'))
    character = json.loads((CHARACTER_MATCH / 'metadata.json').read_text(encoding='utf-8'))
    result = {'cell': [384, 640], 'pivot': [192, 590], 'columns': 4,
              'fps': 24, 'states': {}}
    sources = [(key, STUDY, original['animations'][name]) for key, name in STATES.items()]
    sources += [(key, DIRECTIONAL, directional['animations'][name])
                for key, name in DIRECTIONAL_STATES.items()]
    sources += [(key, REVISION, revision['animations'][name])
                for key, name in REVISION_STATES.items()]
    sources += [('walk-matched', MATCHED, matched['animations']['Walk_Matched'])]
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
        solver = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        solver.setFinestScale(1)
        for i, crop in enumerate(crops):
            xy = ((i % 4)*w, (i // 4)*h)
            map_xy = ((i % 4)*mw, (i // 4)*mh)
            color.paste(crop, xy)
            packed.paste(material_map(crop).resize((mw, mh), Image.Resampling.BOX), map_xy)
            next_index = (i + 1) % len(crops) if src['loop'] else min(i + 1, len(crops) - 1)
            # The matched pack is a sequence of real hand-drawn poses. Optical
            # flow would bend those legs again, so its motion map stays neutral
            # and the runtime displays each supplied frame without mesh warps.
            if next_index != i and key != 'walk-matched' and not key.startswith('matched-'):
                flow = motion_map(crop, crops[next_index], solver)
                motion.paste(flow.resize((mw, mh), Image.Resampling.BOX), map_xy)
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
    # Reuse the study's chroma key and premultiplied-alpha scaling without
    # rebuilding or modifying any of its reviewed sheets.
    sys.path.insert(0, str(ROOT / 'research/energy-animation'))
    import build_study
    for name, (source, root, scale, palm) in TRANSITIONS.items():
        image, point = build_study.full_pose_frame(build_study.key(source), 0, root, scale, 'idle', palm)
        left, top, right, bottom = image.getchannel('A').getbbox()
        x0, y0 = max(0, left-2), max(0, top-2)
        x1, y1 = min(384, right+2), min(640, bottom+2)
        w, h = x1-x0, y1-y0
        mw, mh = (w+1)//2, (h+1)//2
        crop = image.crop((x0, y0, x1, y1))
        color_name = f'hero-energy-{name}.webp'
        normal_name = f'hero-energy-{name}-material.webp'
        flow_name = f'hero-energy-{name}-flow.webp'
        yield WEB / 'assets' / color_name, webp(crop)
        yield WEB / 'assets' / normal_name, webp(material_map(crop).resize((mw, mh), Image.Resampling.BOX))
        yield WEB / 'assets' / flow_name, webp(Image.new('RGB', (mw, mh), (128, 128, 255)))
        # The raised two-hand key has widely separated palms. Their midpoint
        # crosses the face, so keep both actual hand positions for muzzle sparks.
        hands = ([build_study.screen(p, root, scale).round(2).tolist()
                  for p in ((594, 247), (858, 247))] if name == 'raise-both' else None)
        result['states'][name] = {
            'file': 'assets/' + color_name, 'material': 'assets/' + normal_name,
            'flow': 'assets/' + flow_name, 'crop': [x0, y0, w, h], 'mapCell': [mw, mh],
            'frameCount': 1, 'loop': False, 'rootMotionPerCycle': [0, 0],
            'frameData': [{'palm': point, 'hands': hands, 'boots': boot_points(image, {})}],
        }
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
        parser.exit(1, 'Energy assets differ from their study: ' + ', '.join(mismatch) + '\n')
    if args.check:
        print('Energy runtime atlases and material maps match the study.')


if __name__ == '__main__':
    main()
