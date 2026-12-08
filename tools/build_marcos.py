"""Build the new Marcos runtime atlases from the user's PNG animation sets.

Sources: the six user-supplied folders in `art/hero animations/` (1920x1080
RGBA PNGs, 24 fps, duplicates already removed by the user). When the large
source folders are not checked out, `build/hero-animations/` is used instead
(it is a disposable download of the same files).

Rules agreed with the user (2026-12-06):
- The PNG frames are used exactly as supplied. The only pixel change is the
  removal of near-invisible leftover background (alpha haze and isolated
  specks) that is not part of the character; character pixels are untouched.
- Every set is scaled to the idle set, and idle is scaled to the current
  in-game Marcos height, so gameplay size and hitbox stay the same.
- No turning or in-between poses: the runtime snaps from pose to pose.
- Climbing uses the stretch of frames that comes closest to a closed loop.
- Falling plays 0410-0415 and holds 0415; the landing 0416-0446 is its own
  state. The hatch climb-out has no character animation any more.

Outputs follow the existing energy-asset layout (half-density colour cells,
inferred material maps, neutral flow, a `-low` variant) and regenerate
`web/energy-motion-data.js`.
Requires Pillow, NumPy, SciPy and opencv-python-headless.
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_energy_assets import material_map, pack_variant, webp  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
CELL_W, CELL_H = 384, 640
PIVOT_X, PIVOT_Y = 192, 590
FPS = 24

# The current in-game idle (pre-replacement) measured from its shipped atlas:
# opaque silhouette from logical y=138 to y=588 (450 units tall), 2 units
# above the 590 pivot. The new idle is fitted to exactly this.
TARGET_IDLE_HEIGHT = 450.0
TARGET_FLOOR = 588.0


def source_root():
    for candidate in (ROOT / 'art/hero animations', ROOT / 'build/hero-animations'):
        if (candidate / 'clean idle').is_dir():
            return candidate
    raise SystemExit('Marcos PNG folders not found (art/hero animations or build/hero-animations)')


def frames_in(folder):
    return sorted(p for p in folder.iterdir() if p.suffix.lower() == '.png')


# --------------------------------------------------------------------------
# Background-haze removal. Character pixels (alpha >= SOLID) are never
# touched; soft anti-aliased edge pixels are kept when they sit within
# EDGE_KEEP source pixels of the character; everything else is leftover
# background and is cleared. Small detached solid specks are also cleared.
SOLID = 128
EDGE_MIN = 24
EDGE_KEEP = 3.0
SPECK_MAX = 400


def clean(rgba):
    a = rgba[:, :, 3]
    solid = a >= SOLID
    lab, n = ndimage.label(solid)
    if n:
        sizes = ndimage.sum(solid, lab, range(1, n + 1))
        main = np.isin(lab, 1 + np.nonzero(sizes > SPECK_MAX)[0])
        # Small solid pieces close to the body (fingertips, hair tips) stay.
        near = ndimage.distance_transform_edt(~main) <= 12
        small_keep = solid & ~main & near
        body = main | small_keep
    else:
        body = solid
    distance = ndimage.distance_transform_edt(~body)
    keep = body | ((a >= EDGE_MIN) & (distance <= EDGE_KEEP))
    out = rgba.copy()
    out[~keep] = 0
    return out


def load(path):
    with Image.open(path) as image:
        return clean(np.asarray(image.convert('RGBA')))


def opaque_box(rgba):
    ys, xs = np.nonzero(rgba[:, :, 3] >= SOLID)
    return xs.min(), ys.min(), xs.max(), ys.max()


# --------------------------------------------------------------------------
# Per-set placement. `ratio` scales a set to the idle set (measured against
# the same poses in the user's original 452-frame export, where every set
# shared one camera): walking and climbing were re-exported ~15% larger.
# `center` is the source x placed on the pivot; `floor` the source y placed
# on TARGET_FLOOR. Falling frames in the air are aligned by their own soles
# so the drawing follows the physics feet during the drop.
SETS = {
    'matched-idle': dict(folder='clean idle', ratio=1.0, center=959.5, floor=1021),
    'walk-matched': dict(folder='clean walking right', ratio=819 / 948, center=945.0, floor=1038),
    'matched-shoot-up': dict(folder='clean upshot', ratio=1.0, center=959.5, floor=1021),
    'matched-shoot-diagonal': dict(folder='clean diagonal right shot', ratio=1.0, center=959.5, floor=1021),
    'matched-climb': dict(folder='clean climbing', ratio=831 / 977.5, center=956.0, floor=1059),
    'matched-fall': dict(folder='clean falling', ratio=1.0, center=960.0, floor=1020,
                         first=410, last=415, align_soles=True,
                         # The first four in-air frames of the supplied clip
                         # grow frame by frame; 0415 onwards is the correct
                         # size. Head size of each frame relative to 0415,
                         # measured by multi-scale masked template matching
                         # of the 0415 head. Each is enlarged by 1/value so
                         # all falling frames match 0415 (user rule).
                         # tweak1: the user asked for these four frames 10% larger still.
                         # tweak1: user asked for 0415 (the held frame) 15% larger as well.
                         head_scale={410: .8675 / 1.1, 411: .8975 / 1.1, 412: .935 / 1.1, 414: .9675 / 1.1, 415: 1 / 1.15}),
    'matched-land': dict(folder='clean falling', ratio=1.0, center=960.0, floor=1020,
                         first=416, last=446),
}


def number(path):
    return int(''.join(ch for ch in path.stem if ch.isdigit()))


def select(spec, root):
    paths = frames_in(root / spec['folder'])
    lo, hi = spec.get('first', -1), spec.get('last', 10**9)
    return [p for p in paths if lo <= number(p) <= hi]


def place(rgba, scale, center, floor, density):
    """Resample one cleaned source frame into a CELL at `density` (1 = logical)."""
    s = scale * density
    h, w = rgba.shape[:2]
    out_w, out_h = int(CELL_W * density), int(CELL_H * density)
    # Affine: out = (src - (center, floor)) * s + (PIVOT_X, TARGET_FLOOR) * density.
    # Premultiplied resampling keeps the transparent rim free of dark fringes.
    premul = rgba.astype(np.float32)
    premul[:, :, :3] *= premul[:, :, 3:4] / 255.0
    image = Image.fromarray(np.clip(premul, 0, 255).astype(np.uint8), 'RGBA')
    scaled = image.resize((max(1, round(w * s)), max(1, round(h * s))), Image.Resampling.LANCZOS)
    ox = round(PIVOT_X * density - center * s)
    oy = round(TARGET_FLOOR * density - floor * s)
    cell = Image.new('RGBA', (out_w, out_h))
    cell.paste(scaled, (ox, oy))
    arr = np.asarray(cell).astype(np.float32)
    alpha = arr[:, :, 3:4]
    rgb = np.where(alpha > 0, arr[:, :, :3] * 255.0 / np.maximum(alpha, 1), 0)
    arr = np.concatenate([np.clip(rgb, 0, 255), alpha], axis=2).astype(np.uint8)
    arr[:, :, 3][arr[:, :, 3] <= 2] = 0
    arr[arr[:, :, 3] == 0] = 0
    return arr


def idle_scale(root):
    heights = []
    for path in frames_in(root / 'clean idle'):
        x0, y0, x1, y1 = opaque_box(load(path))
        heights.append(y1 - y0)
    return TARGET_IDLE_HEIGHT / float(np.median(heights))


# --------------------------------------------------------------------------
# Climbing loop: the stretch [start, end) whose wrap-around (frame end-1 ->
# frame start) is closest to an ordinary frame-to-frame step.
def best_loop(cells, min_length=16):
    small = [np.asarray(Image.fromarray(c).resize((96, 160), Image.Resampling.BOX)).astype(np.float32)
             for c in cells]
    n = len(small)
    diff = np.zeros((n, n), np.float32)
    for i in range(n):
        for j in range(n):
            diff[i, j] = np.abs(small[i] - small[j]).mean()
    steps = np.array([diff[i, i + 1] for i in range(n - 1)])
    typical = float(np.median(steps))
    best = None
    for start in range(n):
        for end in range(start + min_length, n + 1):
            # Closing the loop means: after frame end-1 comes frame start, so
            # frame `start` should look like the (missing) frame `end`.
            seam = diff[end - 1, start]
            score = abs(seam - typical)
            if best is None or score < best[0] - 1e-6:
                best = (score, start, end, float(seam))
    _, start, end, seam = best
    return start, end, seam, typical


# --------------------------------------------------------------------------
# Landmarks in logical cell coordinates.
def palm_diagonal(cell):
    """The raised hand: the opaque point furthest toward the upper right."""
    a = cell[:, :, 3] >= SOLID
    ys, xs = np.nonzero(a)
    score = xs - ys
    top = score >= score.max() - 6
    return [round(float(xs[top].mean()), 2), round(float(ys[top].mean()), 2)]


def palm_up(cell):
    a = cell[:, :, 3] >= SOLID
    ys, xs = np.nonzero(a)
    top = ys <= ys.min() + 8
    return [round(float(xs[top].mean()), 2), round(float(ys[top].mean()), 2)]


def boots(cell):
    a = cell[:, :, 3]
    result = []
    for left, right in ((0, PIVOT_X), (PIVOT_X, CELL_W)):
        ys, xs = np.where(a[440:640, left:right] > 96)
        if len(xs):
            bottom = int(ys.max())
            near = ys >= bottom - 12
            result.append([round(float(xs[near].mean()) + left, 2), bottom + 440])
        else:
            result.append([160 if left == 0 else 224, TARGET_FLOOR])
    return result


def build(report):
    root = source_root()
    base = idle_scale(root)
    report['idleScale'] = round(base, 5)
    states = {}
    for key, spec in SETS.items():
        paths = select(spec, root)
        scale = base * spec['ratio']
        logical, shipped, numbers = [], [], []
        for path in paths:
            rgba = load(path)
            floor = spec['floor']
            frame_scale = scale / spec.get('head_scale', {}).get(number(path), 1.0)
            if spec.get('align_soles'):
                floor = opaque_box(rgba)[3]
            logical.append(place(rgba, frame_scale, spec['center'], floor, 1))
            shipped.append(place(rgba, frame_scale, spec['center'], floor, .5))
            numbers.append(number(path))
        if key == 'matched-climb':
            start, end, seam, typical = best_loop(logical)
            report['climbLoop'] = dict(first=numbers[start], last=numbers[end - 1],
                                       frames=end - start, seam=round(seam, 3), typicalStep=round(typical, 3))
            logical, shipped, numbers = logical[start:end], shipped[start:end], numbers[start:end]
        states[key] = dict(logical=logical, shipped=shipped, numbers=numbers, scale=scale)
        report.setdefault('sets', {})[key] = dict(frames=len(numbers), first=numbers[0], last=numbers[-1],
                                                  scale=round(scale, 5))
    return states


def frame_data(key, logical, numbers):
    data = []
    for cell, src in zip(logical, numbers):
        entry = {'sourceFrame': src, 'boots': boots(cell)}
        if key == 'matched-shoot-diagonal':
            entry['palm'] = palm_diagonal(cell)
            entry['hands'] = [entry['palm']]
        elif key == 'matched-shoot-up':
            entry['palm'] = palm_up(cell)
        data.append(entry)
    return data


def walk_cadence(states, report):
    """Distance per cycle that keeps the planted sole still (no foot slide).

    The supplied walk treads in place; the planted sole moves backwards a
    near-constant amount per frame. Measured on the source: about 22.15 source
    pixels per frame at the walk set's own scale.
    """
    per_frame_source = 731 / 33  # measured planted-sole shift over the 33-frame cycle
    scale = states['walk-matched']['scale']
    cycle = per_frame_source * scale * len(states['walk-matched']['numbers'])
    report['walkCadenceLogical'] = round(cycle, 2)
    return round(cycle, 2)


def emit(states, report):
    result = {'cell': [CELL_W, CELL_H], 'pivot': [PIVOT_X, PIVOT_Y], 'fps': FPS, 'states': {}}
    for key, st in states.items():
        logical, shipped, numbers = st['logical'], st['shipped'], st['numbers']
        boxes = [Image.fromarray(c).getchannel('A').getbbox() for c in logical]
        x0 = max(0, min(b[0] for b in boxes) - 2)
        y0 = max(0, min(b[1] for b in boxes) - 2)
        x1 = min(CELL_W, max(b[2] for b in boxes) + 2)
        y1 = min(CELL_H, max(b[3] for b in boxes) + 2)
        if (x1 - x0) % 2:
            x1 = x1 + 1 if x1 < CELL_W else x1
            x0 = x0 - 1 if (x1 - x0) % 2 else x0
        if (y1 - y0) % 2:
            y1 = y1 + 1 if y1 < CELL_H else y1
            y0 = y0 - 1 if (y1 - y0) % 2 else y0
        w, h = x1 - x0, y1 - y0
        cells = [Image.fromarray(s[y0 // 2:y0 // 2 + h // 2, x0 // 2:x0 // 2 + w // 2], 'RGBA') for s in shipped]
        mats = [material_map(Image.fromarray(l[y0:y1, x0:x1], 'RGBA')).resize((w // 2, h // 2), Image.Resampling.BOX)
                for l in logical]
        data = frame_data(key, logical, numbers)
        count = len(cells)
        low_index = list(range(0, count, 2)) if count >= 24 else list(range(count))
        variants = [(key, cells, mats, 8 if count > 1 else 1, list(range(count)), FPS),
                    (f'{key}-low', [cells[i] for i in low_index], [mats[i] for i in low_index],
                     4 if len(low_index) > 1 else 1, low_index, FPS * len(low_index) / count)]
        for name, vcells, vmats, columns, indexes, fps in variants:
            color, packed, motion = pack_variant(name, vcells, vmats, columns, .5)
            color_name = f'hero-energy-{name}.webp'
            normal_name = f'hero-energy-{name}-material.webp'
            flow_name = f'hero-energy-{name}-flow.webp'
            yield WEB / 'assets' / color_name, webp(color)
            yield WEB / 'assets' / normal_name, webp(packed)
            yield WEB / 'assets' / flow_name, webp(motion)
            entry = {
                'file': 'assets/' + color_name, 'material': 'assets/' + normal_name,
                'flow': 'assets/' + flow_name, 'crop': [x0, y0, w, h], 'mapCell': list(vmats[0].size),
                'frameCount': len(vcells), 'columns': columns, 'scale': .5, 'fps': round(fps, 4),
                'loop': key in ('matched-idle', 'walk-matched', 'matched-climb'),
                'rootMotionPerCycle': [0, 0], 'frameData': [data[i] for i in indexes],
            }
            if key == 'walk-matched':
                entry['cadenceDistancePerCycle'] = walk_cadence(states, report)
            result['states'][name] = entry
    payload = json.dumps(result, separators=(',', ':'), ensure_ascii=False)
    script = ('/* Generated by tools/build_marcos.py; do not hand-edit. */\n'
              "'use strict';\nconst energyMeta = " + payload + ';\n')
    yield WEB / 'energy-motion-data.js', script.encode('utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report', type=Path, help='write a JSON build report here')
    args = parser.parse_args()
    report = {}
    states = build(report)
    for path, data in emit(states, report):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        print(f'{path.relative_to(ROOT)}: {len(data):,} bytes')
    print(json.dumps(report, indent=1))
    if args.report:
        args.report.write_text(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
