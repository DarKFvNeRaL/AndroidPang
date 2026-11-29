"""Build *experimental* motion-study images, not the game's production atlases.

Usage: python research/animation-study/build_preview_assets.py
Requires Pillow, numpy and scipy. The input art remains untouched. CMU 07_01
frames 55..186 provide the lower-body timing; see RESEARCH.md and mocap/
READMEFIRST.txt for provenance and the required acknowledgment.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import importlib.util
import json
import math
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageOps

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / 'preview-assets'
sys.path.insert(0, str(HERE))
from bvh import read_bvh, joint_positions  # noqa: E402

spec = importlib.util.spec_from_file_location('hero_art', ROOT / 'tools/build_hero_2d.py')
hero = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hero)

# Render at twice the atlas resolution so edges and bent knees are antialiased.
WORK = (512, 640)
CELL = (256, 320)
WORK_SCALE = 500 / 1451
CELL_SCALE = WORK_SCALE / 2
FLOOR = 304
SOURCE_GROUND = 1555
HIPS_REST = 920
DRAW_HEIGHT = 70
BASE_SPEED = 123.2
CLIMB_SPEED = 98
RUNG_PITCH = 10
FRAME_COUNT = 48
COLUMNS = 8
# Leg-only frames have no pixels above y=175. Cropping the transparent space
# cuts decoded image memory by more than half on phones.
GAIT_CROP = (0, 170, 256, 310)
AMPLITUDES = tuple(i / 10 for i in range(1, 11))
BEGIN, END = 55, 186
HORIZONTAL_SCALE = 50


def screen(point):
    x, y = point
    return np.array([256 + (x - 315) * WORK_SCALE,
                     608 + (y - SOURCE_GROUND) * WORK_SCALE])


def smooth01(value):
    value = max(0., min(1., value))
    return value * value * (3 - 2 * value)


def rigid(point, a, b, c, d):
    """Map a point along the source bone AB to the posed bone CD."""
    a, b, c, d = map(np.asarray, (a, b, c, d))
    x, y = np.asarray(point) - a
    source, target = b - a, d - c
    angle = math.atan2(target[1], target[0]) - math.atan2(source[1], source[0])
    co, si = math.cos(angle), math.sin(angle)
    factor = np.linalg.norm(target) / np.linalg.norm(source)
    return c + factor * np.array([co * x - si * y, si * x + co * y])


def warp_limb(source, xs, ys, source_bones, target_bones):
    """Two-bone, triangle-mesh deformation; blend the knee, not rigid slices."""
    sh, sk, sa = source_bones
    th, tk, ta = target_bones

    def bent(x, y):
        weight = smooth01((y - (sk[1] - 70)) / 140)
        first = rigid((x, y), sh, sk, th, tk)
        second = rigid((x, y), sk, sa, tk, ta)
        return screen((1 - weight) * first + weight * second)

    source_grid = np.array([[[x, y] for x in xs] for y in ys], dtype=float)
    target_grid = np.array([[bent(x, y) for x in xs] for y in ys], dtype=float)
    output = Image.new('RGBA', WORK)
    for row in range(len(ys) - 1):
        for col in range(len(xs) - 1):
            triangles = (((row, col), (row, col + 1), (row + 1, col + 1)),
                         ((row, col), (row + 1, col + 1), (row + 1, col)))
            for corners in triangles:
                source_points = np.array([source_grid[y, x] for y, x in corners])
                target_points = np.array([target_grid[y, x] for y, x in corners])
                if abs(np.linalg.det(np.c_[target_points, np.ones(3)])) < 1e-4:
                    continue
                x0 = max(0, int(np.floor(target_points[:, 0].min())) - 1)
                y0 = max(0, int(np.floor(target_points[:, 1].min())) - 1)
                x1 = min(WORK[0], int(np.ceil(target_points[:, 0].max())) + 2)
                y1 = min(WORK[1], int(np.ceil(target_points[:, 1].max())) + 2)
                if x1 <= x0 or y1 <= y0:
                    continue
                local = target_points - [x0, y0]
                coefficients = np.linalg.solve(np.c_[local, np.ones(3)], source_points)
                inverse = (coefficients[0, 0], coefficients[1, 0], coefficients[2, 0],
                           coefficients[0, 1], coefficients[1, 1], coefficients[2, 1])
                patch = source.transform((x1 - x0, y1 - y0), Image.Transform.AFFINE,
                                         inverse, resample=Image.Resampling.BICUBIC)
                mask = Image.new('L', patch.size)
                ImageDraw.Draw(mask).polygon([tuple(point) for point in local], fill=255)
                patch.putalpha(ImageChops.multiply(patch.getchannel('A'), mask))
                output.alpha_composite(patch, (x0, y0))
    return output


def boot_layer(boot, source_pivot, target, theta=0):
    x, y = screen(target)
    co, si = math.cos(theta), math.sin(theta)
    a, b = co / WORK_SCALE, si / WORK_SCALE
    d, e = -si / WORK_SCALE, co / WORK_SCALE
    c = source_pivot[0] - a * x - b * y
    f = source_pivot[1] - d * x - e * y
    return boot.transform(WORK, Image.Transform.AFFINE, (a, b, c, d, e, f),
                          resample=Image.Resampling.BICUBIC)


def body_layer(source, source_hip, target_hip, shear=0):
    x, y = screen(target_hip)
    a = e = 1 / WORK_SCALE
    c, f = source_hip[0] - a * x, source_hip[1] - e * y
    # x_dest = x_source + shear * (y_source - source_hip_y).
    coefficients = (a, -shear * e, c - shear * (f - source_hip[1]), 0, e, f)
    return source.transform(WORK, Image.Transform.AFFINE, coefficients,
                            resample=Image.Resampling.BICUBIC)


def ik(hip, ankle, bend=1, upper=260, lower=225):
    """Two bone IK; bend=1 selects the forward side of a side-view knee."""
    hip, ankle = np.array(hip, dtype=float), np.array(ankle, dtype=float)
    delta = ankle - hip
    distance = np.linalg.norm(delta)
    if distance > upper + lower - 1:
        ankle = hip + delta / distance * (upper + lower - 1)
        delta, distance = ankle - hip, upper + lower - 1
    distance = max(distance, abs(upper - lower) + 1)
    direction = delta / distance
    along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance)
    height = math.sqrt(max(0, upper ** 2 - along ** 2))
    knee = hip + along * direction + bend * height * np.array([direction[1], -direction[0]])
    return knee, ankle


def sample_take(positions, name, phase):
    index = BEGIN + phase * (END - BEGIN)
    i = min(int(index), END - 1)
    fraction = index - i
    values = positions[name]
    point = values[i] * (1 - fraction) + values[i + 1] * fraction
    # Each joint's small end-to-start offset is closed over the measured stride;
    # frame zero (the converter's synthetic T-pose) is never used.
    return point - phase * (values[END] - values[BEGIN])


def foot_pose(positions, side, phase):
    """Return a phase-closed ankle x, angle, lift and support weight.

    The broad, flat support windows are anchored in world space using a linear
    root. The shoe then cancels world travel exactly during those windows.
    Outside support, motion is interpolated from recorded foot/toe positions.
    """
    frame = BEGIN + phase * (END - BEGIN)
    foot = sample_take(positions, side + 'Foot', phase)
    toe = sample_take(positions, side + 'ToeBase', phase)
    root_start = positions['Hips'][BEGIN, 2]
    distance = positions['Hips'][END, 2] - root_start
    x = (foot[2] - root_start) * HORIZONTAL_SCALE
    if side == 'Left':
        start, full_start, full_end, finish = 65, 70, 115, 123
        anchor = float(np.mean(positions['LeftFoot'][75:105, 2]))
    else:
        start, full_start, full_end, finish = 133, 140, 165, 175
        anchor = float(np.mean(positions['RightFoot'][145:165, 2]))
    pin = smooth01((frame - start) / (full_start - start)) * \
        smooth01((finish - frame) / (finish - full_end))
    locked_x = (anchor - root_start - distance * phase) * HORIZONTAL_SCALE
    x = (1 - pin) * x + pin * locked_x
    angle = math.atan2(-(toe[1] - foot[1]), toe[2] - foot[2]) - math.radians(15)
    angle = np.clip(angle, -.38, .65) * (1 - pin)
    lift = (1 - pin) * max(0., min((foot[1] - 1.08) * 28, (toe[1] - .45) * 28))
    return float(x), float(angle), float(lift), float(pin)


def make_inputs():
    walk = hero.green_key(hero.ART / 'generated/walk-neutral-v3.png')
    shoot = hero.green_key(hero.ART / 'generated/shoot-right-vertical-v3.png')
    climb = hero.green_key(hero.ART / 'generated/climb.png')
    back = hero.mask_layer(walk, [(0, 820), (300, 820), (300, 1315), (0, 1315)])
    front = hero.mask_layer(walk, [(300, 820), (672, 820), (672, 1330), (300, 1330)])
    boot = hero.mask_layer(walk, [(365, 1298), (510, 1298), (510, 1335),
                                  (672, 1400), (672, 1569), (365, 1569)])
    px = np.asarray(boot)[:, :, 3]
    by, bx = np.where(px > 128)
    offsets = np.stack((bx - 437, by - 1320), axis=1)
    joints, values, _ = read_bvh(HERE / 'mocap/07_01.bvh')
    positions = joint_positions(joints, values)
    return dict(walk=walk, shoot=shoot, climb=climb, back=back, front=front,
                boot=boot, offsets=offsets, positions=positions)


DATA = None


def gait_config(phase, intensity, data):
    p = data['positions']
    hip = sample_take(p, 'Hips', phase)
    # Capture's small down/up bob is adapted to the stylized drawing.
    hip_y = HIPS_REST - (hip[1] - 16.65) * 30 * intensity
    targets = []
    for side, rest_x in [('Left', -82), ('Right', 82)]:
        x, angle, lift, pin = foot_pose(p, side, phase)
        x = rest_x * (1 - intensity) + x * intensity
        angle *= intensity
        lift *= intensity
        off = data['offsets']
        bottom = float(np.max(math.sin(angle) * off[:, 0] + math.cos(angle) * off[:, 1]))
        targets.append([np.array([300 + x, SOURCE_GROUND - bottom - lift]), angle, lift, pin])
    # A walk retains at least one supporting shoe, including contact handoff.
    baseline = min(target[2] for target in targets)
    for ankle, _, _, _ in targets:
        ankle[1] += baseline
    # Do not clamp an ankle away from its planted target: lower the hips just
    # enough when the longer stylized stride would otherwise overextend a leg.
    for (ankle, _, _, _), x_offset in zip(targets, (-8, 8)):
        dx = ankle[0] - (300 + x_offset)
        max_y = math.sqrt(max(0, 484 ** 2 - dx ** 2))
        hip_y = max(hip_y, ankle[1] - max_y)
    return float(hip_y), targets


def gait_frame(phase, intensity, data, hip_override=None):
    hip_y, targets = gait_config(phase, intensity, data)
    if hip_override is not None:
        # Anticipate extreme contacts rather than jerking the body down at the
        # last moment. The smoothed hip is never higher than reach permits.
        hip_y = max(hip_y, hip_override)
    result = Image.new('RGBA', WORK)
    source_bones = [((215, 870), (190, 1120), (172, 1305)),
                    ((375, 870), (425, 1120), (435, 1320))]
    grids = [np.linspace(0, 300, 7), np.linspace(300, 672, 8)]
    ys = [820, 860, 900, 960, 1020, 1080, 1120, 1160, 1220, 1270, 1310, 1330]
    for leg, (source, bones, xoff) in enumerate(zip((data['back'], data['front']),
                                                     source_bones, (-8, 8))):
        ankle, theta, _, _ = targets[leg]
        hip = np.array([300 + xoff, hip_y])
        knee, solved_ankle = ik(hip, ankle)
        pants = warp_limb(source, grids[leg], ys, bones, (hip, knee, solved_ankle))
        shoe = boot_layer(data['boot'], (437, 1320), solved_ankle, theta)
        if leg == 0:
            pants = ImageEnhance.Brightness(pants).enhance(.86)
            shoe = ImageEnhance.Brightness(shoe).enhance(.86)
        result.alpha_composite(pants)
        result.alpha_composite(shoe)
    # Clip any stray antialias/pants pixels at the visual floor, not the motion.
    result.paste((0, 0, 0, 0), (0, 610, WORK[0], WORK[1]))
    return result.resize(CELL, Image.Resampling.LANCZOS), (hip_y - HIPS_REST) * CELL_SCALE


def sheet(images, path, crop=None):
    rows = math.ceil(len(images) / COLUMNS)
    width, height = (crop[2] - crop[0], crop[3] - crop[1]) if crop else CELL
    atlas = Image.new('RGBA', (width * COLUMNS, height * rows))
    for index, frame in enumerate(images):
        if crop:
            bbox = frame.getchannel('A').getbbox()
            if bbox and (bbox[0] < crop[0] or bbox[1] < crop[1] or
                         bbox[2] > crop[2] or bbox[3] > crop[3]):
                raise ValueError(f'Frame {index} exceeds the leg-atlas crop: {bbox}')
            frame = frame.crop(crop)
        atlas.alpha_composite(frame, ((index % COLUMNS) * width, (index // COLUMNS) * height))
    atlas.save(path, 'WEBP', quality=91, method=6)


def smooth_hips(raw):
    """Limit hip-speed spikes, anticipating leg extension without sliding feet.

    The circular upper envelope lowers the hip early enough to keep both ankle
    targets reachable. A short periodic filter softens its corners, and an
    offset restores any required clearance lost by filtering.
    """
    game_per_source = CELL_SCALE * DRAW_HEIGHT / CELL[1]
    slope = 24 / game_per_source  # source-art units per cycle
    count = len(raw)
    if max(abs(raw[(i + 1) % count] - raw[i]) for i in range(count)) <= slope / count:
        return list(raw)
    roof = [max(raw[j] - slope * min((i - j) % count, (j - i) % count) / count
                for j in range(count)) for i in range(count)]
    weights = (1, 2, 3, 2, 1)
    result = [sum(weights[k] * roof[(i + k - 2) % count] for k in range(5)) / sum(weights)
              for i in range(count)]
    clearance = max(0, max(raw[i] - result[i] for i in range(count)))
    return [value + clearance for value in result]


def gait_sheet(intensity):
    images, offsets = [], []
    raw_hips = [gait_config(index / FRAME_COUNT, intensity, DATA)[0] for index in range(FRAME_COUNT)]
    hips = smooth_hips(raw_hips)
    for index in range(FRAME_COUNT):
        frame, hip = gait_frame(index / FRAME_COUNT, intensity, DATA, hip_override=hips[index])
        images.append(frame)
        offsets.append(round(hip, 5))
    name = f'gait-{round(intensity * 100):03}.webp'
    sheet(images, OUT / name, crop=GAIT_CROP)
    return {'intensity': intensity, 'file': name, 'hipOffsets': offsets}


def make_upper(data):
    shot = data['shoot']
    upper = hero.torso_layer(shot, [(400, 735), (448, 735), (505, 815), (505, 870),
                                    (475, 899), (430, 899), (410, 865)])
    # One rifle and both hands are part of the same image: no double-weapon
    # crossfade. A shear aligns the barrel with the vertical projectile axis.
    body_layer(upper, (365, 870), (300, HIPS_REST), shear=.10).resize(
        CELL, Image.Resampling.LANCZOS).save(OUT / 'upper.webp', 'WEBP', quality=94)

    # A small hand-painted eyelid on the same upper-body drawing for an idle blink.
    blink = shot.copy()
    d = ImageDraw.Draw(blink)
    d.polygon([(255, 425), (261, 413), (272, 406), (285, 407), (294, 416),
               (296, 435), (289, 445), (278, 448), (265, 443), (256, 435)],
              fill=(246, 201, 174, 255))
    d.line([(258, 424), (266, 429), (277, 431), (287, 428), (293, 422)],
           fill=(73, 38, 34, 255), width=4, joint='curve')
    d.polygon([(322, 402), (327, 398), (333, 401), (339, 415),
               (339, 428), (333, 430), (327, 421)], fill=(246, 201, 174, 255))
    d.line([(323, 410), (327, 415), (333, 417), (338, 415)],
           fill=(73, 38, 34, 255), width=3, joint='curve')
    upper_blink = hero.torso_layer(blink, [(400, 735), (448, 735), (505, 815), (505, 870),
                                          (475, 899), (430, 899), (410, 865)])
    body_layer(upper_blink, (365, 870), (300, HIPS_REST), shear=.10).resize(
        CELL, Image.Resampling.LANCZOS).save(OUT / 'upper-blink.webp', 'WEBP', quality=94)


def climb_inputs(data):
    climb = data['climb']
    left_poly = [(0, 345), (155, 345), (155, 452), (99, 474), (100, 570), (0, 570)]
    right_poly = [(505, 335), (672, 335), (672, 535), (550, 535), (535, 500), (525, 470)]
    mask = Image.new('L', climb.size)
    d = ImageDraw.Draw(mask)
    d.rectangle((0, 0, 672, 805), fill=255)
    d.polygon([(115, 785), (205, 785), (205, 910), (115, 910)], fill=255)
    d.polygon([(185, 795), (350, 795), (350, 900), (185, 900)], fill=255)
    # Preserve the complete strapped gun and avoid leaving the old bent thigh.
    d.polygon([(305, 765), (350, 755), (425, 912), (398, 925)], fill=255)
    d.polygon(left_poly, fill=0)
    d.polygon(right_poly, fill=0)
    torso = climb.copy()
    torso.putalpha(ImageChops.multiply(climb.getchannel('A'), mask))
    pants = hero.mask_layer(climb, [(205, 805), (350, 805), (370, 1060),
                                   (380, 1190), (380, 1310), (140, 1310),
                                   (140, 910), (205, 910)])
    boot = hero.mask_layer(climb, [(190, 1280), (380, 1280), (390, 1570), (190, 1570)])
    return dict(torso=torso, pants=[pants, ImageOps.mirror(pants)],
                boot=[boot, ImageOps.mirror(boot)],
                hands=[hero.mask_layer(climb, left_poly), hero.mask_layer(climb, right_poly)])


def climb_wave(phase):
    phase %= 1
    # During the first half the foot is planted while the body rises past it.
    # The second half lifts it to the next rung with an eased swing.
    return -1 + 4 * phase if phase < .5 else 1 - 2 * smooth01((phase - .5) / .5)


def climb_frame(phase, parts):
    result = Image.new('RGBA', WORK)
    bones = [((270, 850), (260, 1090), (278, 1290)),
             ((402, 850), (412, 1090), (394, 1290))]
    grids = [np.linspace(140, 380, 7), np.linspace(292, 532, 7)]
    ys = [805, 850, 900, 960, 1020, 1060, 1090, 1120, 1180, 1240, 1280, 1310]
    # Half a rung in original art coordinates, given the current on-screen size.
    amplitude = (RUNG_PITCH / 2) / (CELL_SCALE * DRAW_HEIGHT / CELL[1])
    for leg in range(2):
        wave = climb_wave(phase + leg * .5)
        hip = np.array([250 if leg == 0 else 425, 850])
        ankle = np.array([245 if leg == 0 else 430, 1155 + amplitude * wave])
        knee, solved_ankle = ik(hip, ankle, bend=-1 if leg == 0 else 1, upper=240, lower=200)
        pants = warp_limb(parts['pants'][leg], grids[leg], ys, bones[leg],
                          (hip, knee, solved_ankle))
        shoe = boot_layer(parts['boot'][leg], bones[leg][2], solved_ankle)
        if leg == 0:
            pants = ImageEnhance.Brightness(pants).enhance(.9)
            shoe = ImageEnhance.Brightness(shoe).enhance(.9)
        result.alpha_composite(pants)
        result.alpha_composite(shoe)
    result.alpha_composite(body_layer(parts['torso'], (340, 850), (335, 850)))
    # This is an illustrative hand reach, not an exact hand-to-rung IK solution.
    wave = climb_wave(phase)
    for layer, pivot, stretch in [(parts['hands'][0], (80, 565), 1 - .24 * wave),
                                  (parts['hands'][1], (570, 530), 1 + .24 * wave)]:
        ax, ay = screen((335, 850))
        sx = 340 - ax / WORK_SCALE
        sy = pivot[1] + (850 - ay / WORK_SCALE - pivot[1]) / stretch
        co = (1 / WORK_SCALE, 0, sx, 0, 1 / (WORK_SCALE * stretch), sy)
        result.alpha_composite(layer.transform(WORK, Image.Transform.AFFINE, co,
                                               resample=Image.Resampling.BICUBIC))
    return result.resize(CELL, Image.Resampling.LANCZOS)


def main():
    global DATA
    OUT.mkdir(parents=True, exist_ok=True)
    DATA = make_inputs()
    make_upper(DATA)
    idle, idle_hip = gait_frame(0, 0, DATA)
    idle.save(OUT / 'idle-legs.webp', 'WEBP', quality=91)
    print('Generated upper body and rest pose.', flush=True)
    with ProcessPoolExecutor(max_workers=2) as pool:
        gaits = list(pool.map(gait_sheet, AMPLITUDES))
    print('Generated ten retargeted gait levels.', flush=True)
    parts = climb_inputs(DATA)
    sheet([climb_frame(i / FRAME_COUNT, parts) for i in range(FRAME_COUNT)], OUT / 'climb.webp')
    root = DATA['positions']['Hips']
    stride = float((root[END, 2] - root[BEGIN, 2]) * HORIZONTAL_SCALE * CELL_SCALE * DRAW_HEIGHT / CELL[1])
    metadata = dict(cell=list(CELL), floor=FLOOR, columns=COLUMNS, frames=FRAME_COUNT,
                    gaitCrop=list(GAIT_CROP), idleHipOffset=idle_hip, gaits=gaits, strideUnits=stride,
                    baseSpeed=BASE_SPEED, boostedSpeed=154, climbSpeed=CLIMB_SPEED,
                    rungPitch=RUNG_PITCH, climbStride=RUNG_PITCH * 2,
                    sourceFrames=[BEGIN, END], captureFrameTime=.0083333,
                    upperPivot=[125.42, 194.60], muzzle=[130.70, 50.67])
    (OUT / 'metadata.json').write_text(json.dumps(metadata, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'Generated climb and metadata. Full stride: {stride:.3f} game units; '
          f'base cycle: {stride / BASE_SPEED:.3f} seconds.', flush=True)


if __name__ == '__main__':
    main()
