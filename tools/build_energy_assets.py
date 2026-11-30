"""Prepare compact runtime atlases and approximate 2.5D material maps.

The reviewed study is the source of truth; it is never changed here. Each
runtime cell is cropped to a state-wide union so the exact pose pixels and
coordinates survive without decoding empty space on a phone. The companion
opaque RGB atlas packs tangent-space normal X/Y in R/G and a baked silhouette
occlusion factor in B. A separate RG motion field is used for single-image
interpolation between neighboring frames without ghosted crossfades. Both are
approximations inferred from 2D artwork, not a scanned 3D surface or a rig.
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
STUDY = ROOT / 'art/energy-character/animation-pack'
WEB = ROOT / 'web'
STATES = {
    'idle': 'Idle',
    'walk': 'Walk_Right',
    'climb': 'Climb_Ladder',
    'descend': 'Descend_Ladder',
    'shoot': 'Shoot_Up',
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


def assets():
    original = json.loads((STUDY / 'metadata.json').read_text(encoding='utf-8'))
    result = {'cell': [384, 640], 'pivot': [192, 590], 'columns': 4,
              'fps': 24, 'states': {}}
    for key, name in STATES.items():
        src = original['animations'][name]
        with Image.open(STUDY / src['file']) as image:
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
        color = Image.new('RGBA', (4*w, 6*h))
        packed = Image.new('RGB', (4*w, 6*h), (128, 128, 255))
        motion = Image.new('RGB', (4*w, 6*h), (128, 128, 255))
        crops = [frame.crop((x0, y0, x1, y1)) for frame in frames]
        solver = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        solver.setFinestScale(1)
        for i, crop in enumerate(crops):
            xy = ((i % 4)*w, (i // 4)*h)
            color.paste(crop, xy)
            packed.paste(material_map(crop), xy)
            next_index = (i + 1) % len(crops) if src['loop'] else min(i + 1, len(crops) - 1)
            if next_index != i:
                motion.paste(motion_map(crop, crops[next_index], solver), xy)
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
            'frameCount': src['frameCount'],
            'loop': src['loop'],
            'rootMotionPerCycle': src['rootMotionPerCycle'],
            'frameData': src['frameData'],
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
