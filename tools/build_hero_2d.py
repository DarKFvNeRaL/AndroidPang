"""Build the offline 2D player atlases from the approved reference and pose art.

Requires Pillow, numpy and scipy. The runtime only needs the resulting WebPs;
all animation remains local and the original pose files are left untouched.
"""
from pathlib import Path
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageOps
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'art/character-2d'
OUT = ROOT / 'web/assets'
CELL = (256, 320)
WORK = (320, 420)
ORIGIN = (160, 360)
FLOOR = 304
RESAMPLE = Image.Resampling.BICUBIC
WALK_RIG = ((215, 870), (375, 870), (146, 1542), (517, 1497))
SHOOT_RIG = ((205, 865), (380, 865), (129, 1536), (463, 1536))
STRIDE = 145


def green_key(path):
    """Matte the varying green backdrop; unmix the edge to prevent a halo."""
    image = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    # All selected poses have a clear green strip at both sides of each row.
    edges = np.concatenate((image[:, :10], image[:, -10:]), axis=1)
    bg = np.median(edges, axis=1)[:, None, :]
    excess = image[:, :, 1] - np.maximum(image[:, :, 0], image[:, :, 2])
    bg_excess = bg[:, :, 1] - np.maximum(bg[:, :, 0], bg[:, :, 2])
    alpha = np.clip((bg_excess - excess - 12) / np.maximum(bg_excess - 12, 1), 0, 1)
    clean = np.clip((image - (1 - alpha[:, :, None]) * bg) /
                    np.maximum(alpha[:, :, None], .03), 0, 255)
    # The source costume has no green. Remove residual key colour from
    # antialiased outline pixels rather than leaving a neon fringe.
    edge = (alpha > 0) & (alpha < .98) & (excess > 0)
    clean[:, :, 1][edge] = np.minimum(clean[:, :, 1][edge],
                                      np.maximum(clean[:, :, 0][edge], clean[:, :, 2][edge]) + 8)
    rgba = np.dstack((clean.astype(np.uint8), (255 * alpha).astype(np.uint8)))
    return Image.fromarray(rgba, 'RGBA')


def reference_key(path):
    """Only flood-key the black background, not black details inside the art."""
    rgba = np.asarray(Image.open(path).convert('RGBA')).copy()
    dark = np.max(rgba[:, :, :3], axis=2) <= 10
    seed = np.zeros(dark.shape, dtype=bool)
    seed[0, :] = dark[0, :]
    seed[-1, :] = dark[-1, :]
    seed[:, 0] = dark[:, 0]
    seed[:, -1] = dark[:, -1]
    background = ndimage.binary_propagation(seed, mask=dark)
    rgba[:, :, 3][background] = 0
    # Soften only the near-black outside edge; leave interior shadows intact.
    boundary = ndimage.binary_dilation(background) & ~background
    brightness = np.max(rgba[:, :, :3], axis=2)
    rgba[:, :, 3][boundary] = np.minimum(rgba[:, :, 3][boundary],
                                         np.clip(brightness[boundary].astype(int) * 7, 0, 255))
    return Image.fromarray(rgba, 'RGBA')


def mask_layer(image, polygon):
    mask = Image.new('L', image.size)
    ImageDraw.Draw(mask).polygon(polygon, fill=255)
    layer = image.copy()
    layer.putalpha(ImageChops.multiply(image.getchannel('A'), mask))
    return layer


def torso_layer(image, pouch_polygon):
    """Keep the waist and pouch while tapering the hips over the moving legs."""
    mask = Image.new('L', image.size)
    d = ImageDraw.Draw(mask)
    d.rectangle((0, 0, 672, 820), fill=255)
    d.polygon([(150, 810), (405, 810), (385, 850), (335, 895),
               (255, 895), (190, 850), (150, 850)], fill=255)
    d.polygon(pouch_polygon, fill=255)
    layer = image.copy()
    layer.putalpha(ImageChops.multiply(image.getchannel('A'), mask))
    return layer


def render_layer(image, anchor_x, ground_y, scale, angle=0, pivot=(0, 0), stretch_y=1, shear_x=0):
    """Transform a cutout about a joint into the common, oversize work canvas."""
    ox, oy = ORIGIN
    px, py = pivot
    co, si = math.cos(angle), math.sin(angle)
    xbase, ybase = anchor_x - ox / scale, ground_y - oy / scale
    # Inverse rotation, vertical stretch, and optional horizontal shear.
    a, b = co / scale, si / scale
    c = px + co * (xbase - px) + si * (ybase - py)
    d, e = -si / (scale * stretch_y), co / (scale * stretch_y)
    f = py + (-si * (xbase - px) + co * (ybase - py)) / stretch_y
    coeffs = (a - shear_x*d, b - shear_x*e, c - shear_x*(f - py), d, e, f)
    return image.transform(WORK, Image.Transform.AFFINE, coeffs, resample=RESAMPLE)


def balanced_angle(hip, foot, stretch, rest, displacement):
    """Find a leg angle for an exact horizontal foot displacement.

    Solving per leg instead of applying equal angles compensates for different
    boot shapes and offsets, so both feet travel the same distance per stride.
    """
    dx, dy = foot[0] - hip[0], (foot[1] - hip[1]) * stretch
    target = dx * math.cos(rest) - dy * math.sin(rest) + displacement
    angle = rest
    for _ in range(5):
        x = dx * math.cos(angle) - dy * math.sin(angle)
        slope = -dx * math.sin(angle) - dy * math.cos(angle)
        angle -= (x - target) / slope
    return angle


def compose(layers):
    frame = Image.new('RGBA', WORK)
    for layer in layers:
        frame.alpha_composite(layer)
    # Anchor the lowest visible shoe to the floor even when legs swing.
    opaque = frame.getchannel('A').point(lambda a: 255 if a > 40 else 0)
    bbox = opaque.getbbox()
    if bbox is None:
        raise ValueError('empty character frame')
    result = Image.new('RGBA', CELL)
    result.alpha_composite(frame, (CELL[0] // 2 - ORIGIN[0], FLOOR - (bbox[3] - 1)))
    return result


def sheet(name, frames, columns=4):
    rows = math.ceil(len(frames) / columns)
    atlas = Image.new('RGBA', (CELL[0] * columns, CELL[1] * rows))
    for i, frame in enumerate(frames):
        atlas.alpha_composite(frame, ((i % columns) * CELL[0], (i // columns) * CELL[1]))
    atlas.save(OUT / ('hero-2d-' + name + '.webp'), 'WEBP', quality=90, method=6)
    print(name, len(frames), (OUT / ('hero-2d-' + name + '.webp')).stat().st_size)


def run():
    OUT.mkdir(parents=True, exist_ok=True)
    # The supplied front image is the actual idle art. Move only its upper
    # body about the waist; hand-drawn lids make a brief blink in the loop.
    idle = reference_key(ART / 'reference.png')
    blink = idle.copy()
    d = ImageDraw.Draw(blink)
    for x1, x2 in ((84, 100), (116, 132)):
        d.ellipse((x1, 132, x2, 144), fill=(225, 198, 180, 255))
        d.arc((x1 + 1, 132, x2 - 1, 142), 10, 170, fill=(59, 40, 42, 255), width=2)
    idle_legs = mask_layer(idle, [(0, 305), (255, 305), (255, 596), (0, 596)])
    idle_frames = []
    for n in range(24):
        upper = blink if n in (17, 18) else idle
        upper = mask_layer(upper, [(0, 0), (255, 0), (255, 320), (0, 320)])
        breath = 1 + .014 * math.sin(2 * math.pi * n / 24)
        idle_frames.append(compose([
            render_layer(idle_legs, 128, 589, 250 / 545),
            render_layer(upper, 128, 589, 250 / 545, pivot=(128, 310), stretch_y=breath),
        ]))
    sheet('idle', idle_frames)

    # A neutral two-legged pose replaces the asymmetric old stride. The feet
    # have different shapes, so normalize their height and solve for the SAME
    # horizontal travel in opposite phases rather than using equal rotations.
    walk = green_key(ART / 'generated/walk-neutral-v3.png')
    walk_body = torso_layer(walk, [(335, 730), (425, 730), (500, 805),
                                    (500, 870), (465, 899), (380, 900), (345, 860)])
    walk_back = mask_layer(walk, [(0, 840), (300, 840), (300, 1571), (0, 1571)])
    walk_front = mask_layer(walk, [(300, 840), (672, 840), (672, 1571), (300, 1571)])
    hip_l, hip_r, foot_l, foot_r = WALK_RIG
    stretch_r = (foot_l[1]-hip_l[1]) / (foot_r[1]-hip_r[1])
    # In a side-view gait both hip joints project near the body's centre.
    # Align them before balancing the swing; otherwise the limbs cross as an X
    # on one half of the cycle and form a V on the other.
    offset_l, offset_r = 300-hip_l[0], 300-hip_r[0]
    midpoint = (foot_l[0]+offset_l + foot_r[0]+offset_r) / 2
    rest_l = balanced_angle(hip_l, foot_l, 1, 0, midpoint-foot_l[0]-offset_l)
    rest_r = balanced_angle(hip_r, foot_r, stretch_r, 0, midpoint-foot_r[0]-offset_r)
    walk_frames = []
    for n in range(16):
        stride = STRIDE * math.sin(2 * math.pi * n / 16)
        a_l = balanced_angle(hip_l, foot_l, 1, rest_l, stride)
        a_r = balanced_angle(hip_r, foot_r, stretch_r, rest_r, -stride)
        walk_frames.append(compose([
            render_layer(walk_back, 315-offset_l, 1561, 250 / 1451, a_l, hip_l),
            render_layer(walk_front, 315-offset_r, 1561, 250 / 1451, a_r, hip_r, stretch_y=stretch_r),
            render_layer(walk_body, 315, 1561, 250 / 1451),
        ]))
    sheet('walk', walk_frames)

    # One anatomically correct two-handed aiming pose serves both standing and
    # moving shots. Straighten its rifle to vertical by shearing the upper body
    # about the waist; this keeps both hands attached and puts the muzzle over
    # the real projectile origin. Recoil is vertical in the runtime renderer.
    shoot = green_key(ART / 'generated/shoot-right-vertical-v3.png')
    shoot_body = torso_layer(shoot, [(400, 735), (448, 735), (505, 815),
                                       (505, 870), (475, 899), (430, 899), (410, 865)])
    shoot_left = mask_layer(shoot, [(0, 840), (300, 840), (300, 1571), (0, 1571)])
    shoot_right = mask_layer(shoot, [(300, 840), (672, 840), (672, 1571), (300, 1571)])
    shot_hip_l, shot_hip_r, shot_foot_l, shot_foot_r = SHOOT_RIG
    shot_offset_l, shot_offset_r = 300-shot_hip_l[0], 300-shot_hip_r[0]
    shot_midpoint = (shot_foot_l[0]+shot_offset_l + shot_foot_r[0]+shot_offset_r) / 2
    shot_rest_l = balanced_angle(shot_hip_l, shot_foot_l, 1, 0, shot_midpoint-shot_foot_l[0]-shot_offset_l)
    shot_rest_r = balanced_angle(shot_hip_r, shot_foot_r, 1, 0, shot_midpoint-shot_foot_r[0]-shot_offset_r)
    def shooting_frame(left_angle, right_angle, moving=True):
        offset_l = shot_offset_l if moving else 0
        offset_r = shot_offset_r if moving else 0
        return compose([
            render_layer(shoot_left, 390-offset_l, 1555, 250 / 1320, left_angle, shot_hip_l),
            render_layer(shoot_right, 390-offset_r, 1555, 250 / 1320, right_angle, shot_hip_r),
            render_layer(shoot_body, 390, 1555, 250 / 1320, pivot=(390, 865), shear_x=.11),
        ])
    shoot_frames = []
    for n in range(16):
        stride = STRIDE * math.sin(2 * math.pi * n / 16)
        a_l = balanced_angle(shot_hip_l, shot_foot_l, 1, shot_rest_l, stride)
        a_r = balanced_angle(shot_hip_r, shot_foot_r, 1, shot_rest_r, -stride)
        shoot_frames.append(shooting_frame(a_l, a_r))
    sheet('shoot-walk', shoot_frames)
    sheet('shoot-idle', [shooting_frame(0, 0, moving=False)], columns=1)

    # Rear pose retains the rifle on its strap. Independently stretch the two
    # hands at their wrist pivots. Alternate a bent and a straight leg, mirrored
    # individually, so the rifle and head never flip with the steps.
    climb = green_key(ART / 'generated/climb.png')
    left_hand_poly = [(0, 345), (155, 345), (155, 452), (99, 474), (100, 570), (0, 570)]
    right_hand_poly = [(505, 335), (672, 335), (672, 535), (550, 535), (535, 500), (525, 470)]
    left_hand = mask_layer(climb, left_hand_poly)
    right_hand = mask_layer(climb, right_hand_poly)
    torso_mask = Image.new('L', climb.size)
    d = ImageDraw.Draw(torso_mask)
    d.rectangle((0, 0, 672, 805), fill=255)
    # Keep the pouch, centre of the waist and the rifle barrel, but not the
    # original raised thigh (otherwise a third leg remains when limbs swap).
    d.polygon([(115, 785), (205, 785), (205, 910), (115, 910)], fill=255)
    d.polygon([(185, 795), (350, 795), (350, 900), (185, 900)], fill=255)
    d.polygon([(305, 765), (350, 755), (425, 912), (398, 925)], fill=255)
    d.polygon(left_hand_poly, fill=0)
    d.polygon(right_hand_poly, fill=0)
    torso = climb.copy()
    torso.putalpha(ImageChops.multiply(climb.getchannel('A'), torso_mask))
    straight = mask_layer(climb, [(205, 805), (350, 805), (370, 1060),
                                   (380, 1190), (380, 1571), (140, 1571),
                                   (140, 910), (205, 910)])
    bent = mask_layer(climb, [(350, 790), (672, 790), (672, 1250),
                               (385, 1250), (350, 960)])
    climb_frames = []
    for n in range(16):
        phase = 2 * math.pi * n / 16
        swing = math.sin(phase)
        if n < 8:
            legs = [render_layer(straight, 340, 1548, 250 / 1456, -.04*swing, (270, 870)),
                    render_layer(bent, 340, 1548, 250 / 1456, .05*swing, (390, 850))]
        else:
            legs = [render_layer(ImageOps.mirror(straight), 340, 1548, 250 / 1456, .04*swing, (402, 870)),
                    render_layer(ImageOps.mirror(bent), 340, 1548, 250 / 1456, -.05*swing, (282, 850))]
        climb_frames.append(compose(legs + [
            render_layer(torso, 340, 1548, 250 / 1456),
            render_layer(left_hand, 340, 1548, 250 / 1456, pivot=(80, 565), stretch_y=1 + .20*math.cos(phase)),
            render_layer(right_hand, 340, 1548, 250 / 1456, pivot=(570, 530), stretch_y=1 - .20*math.cos(phase)),
        ]))
    sheet('climb', climb_frames)

    clear = green_key(ART / 'generated/celebrate.png')
    sheet('clear', [compose([render_layer(clear, 310, 1558, 250 / 1440)])], columns=1)


if __name__ == '__main__':
    run()
