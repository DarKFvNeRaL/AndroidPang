"""Make a separate, provisional action pack for the approved matched walk.

The user-supplied walking sheet is an input/reference only and is never
rewritten. The new single-pose drawings are keyed, fitted to the same pivot,
and turned into modest cutout/recoil motion. Rear limbs are deformed from one
consistent drawing rather than swapping an asymmetrical pouch between sides.
These are approximations, not hand-animated in-betweens or tracked grips.

All recorded coordinates stay in the logical 384 x 640 cell space; the cells
themselves render at double density (768 x 1280) with 48 baked frames per
cycle. Requires Pillow, NumPy, and opencv-python-headless.
"""
from __future__ import annotations

import argparse
import io
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
import energy_rig as rig

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'art/energy-character/character-match'
SRC = OUT / 'source'

# Logical cell and frame count. RES doubles only the rendered pixel density.
W, H, N, RES = 384, 640, 48, rig.RES
CENTER, FLOOR = 192, 590
FRONT_ROOT, FRONT_SCALE = (400, 1243), 452 / 1021
BACK_ROOT, BACK_SCALE = (512, 940), 452 / 850
OUT_W, OUT_H = W * RES, H * RES
YY, XX = np.mgrid[:OUT_H, :OUT_W].astype(np.float32)


def keyed(name, collar=False, rgb=None):
    """Chroma key to premultiplied RGBA, keeping the old source file intact."""
    if rgb is None:
        rgb = np.asarray(Image.open(SRC / name).convert('RGB'), dtype=np.float32).copy()
    else:
        rgb = rgb.astype(np.float32).copy()
    if collar:
        # The rear draft invented a green neck lining, the same color as the
        # key. Paint just that enclosed detail dark red before removing green.
        yy, xx = np.indices(rgb.shape[:2])
        green = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
        area = (xx >= 448) & (xx <= 574) & (yy >= 314) & (yy <= 342) & (green > 10)
        shade = (rgb[:, :, 1][area] / 255).clip(0, 1)
        rgb[:, :, 0][area] = 52 + 40 * shade
        rgb[:, :, 1][area] = 14 + 14 * shade
        rgb[:, :, 2][area] = 20 + 12 * shade
    bg = np.median(np.concatenate((rgb[:, :8], rgb[:, -8:]), axis=1), axis=1)[:, None, :]
    excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
    bg_excess = bg[:, :, 1] - np.maximum(bg[:, :, 0], bg[:, :, 2])
    a = np.clip((bg_excess - excess - 12) / np.maximum(bg_excess - 12, 1), 0, 1)
    _, labels, stats, _ = cv2.connectedComponentsWithStats((a > .08).astype(np.uint8), 8)
    if len(stats) <= 1:
        raise ValueError(f'No character found in {name}')
    main = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    keep = cv2.dilate((labels == main).astype(np.uint8), np.ones((5, 5), np.uint8))
    a *= keep
    clean = np.clip((rgb - (1-a[..., None]) * bg) / np.maximum(a[..., None], .03), 0, 255)
    edge = (a > 0) & (a < .98) & (excess > 0)
    clean[:, :, 1][edge] = np.minimum(clean[:, :, 1][edge],
                                      np.maximum(clean[:, :, 0][edge], clean[:, :, 2][edge]) + 8)
    return np.dstack((clean * a[..., None], a * 255)).round().astype('uint8')


def raise_arms_inward(name='shoot-up-key.png', phi=30.0):
    """Swing the drawn raised forearms and gloves inward about the elbows.

    Approved up-shot pose: hands move closer over the head and the forearms
    cross in front of the hair. Only the forearm/glove polygon rotates; the
    elbow stays on the sleeve top, so no body pixels are deformed. Returns
    the RGB key plus the rotated glove marker positions in source space.
    """
    im = np.asarray(Image.open(SRC / name).convert('RGB'), dtype=np.float32).copy()
    h, w = im.shape[:2]
    bg = np.array([22, 200, 78], np.float32)
    elbow_y = 415
    left = [(150, 160), (312, 160), (312, 330), (282, 330), (282, elbow_y),
            (203, elbow_y), (203, 330), (150, 330)]
    right = [(800 - x, y) for x, y in left]
    result = im.copy()
    layers = []
    for poly, piv, sgn in [(left, (250.0, 415.0), 1), (right, (550.0, 415.0), -1)]:
        m = np.zeros((h, w), np.uint8)
        cv2.fillPoly(m, [np.array(poly, np.int32)], 255)
        dist = np.linalg.norm(im - bg, axis=2)
        alpha = np.clip((dist - 40) / 40, 0, 1) * (m > 0)
        layer = np.dstack([im, alpha * 255]).astype(np.float32)
        t = math.radians(sgn * phi)
        R = np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])
        pv = np.array(piv)
        M = np.zeros((2, 3), np.float32)
        M[:, :2] = R
        M[:, 2] = pv - R @ pv
        layers.append((m, layer, M, R, pv))
    for m, _, _, _, _ in layers:
        result[m > 0] = bg
    for m, layer, M, _, _ in layers:
        rot = cv2.warpAffine(layer, M, (w, h), flags=cv2.INTER_CUBIC,
                             borderMode=cv2.BORDER_CONSTANT)
        a = rot[..., 3:4] / 255
        result = rot[..., :3] * a + result * (1 - a)
    # Glove markers: the original hand points carried through the same rotation.
    markers = []
    for (x, y), (_, _, _, R, pv) in zip([(215, 235), (585, 235)], layers):
        q = R @ (np.array([x, y], float) - pv) + pv
        markers.append((round(float(q[0]), 2), round(float(q[1]), 2)))
    return np.clip(result, 0, 255), markers


def shoot_up_key():
    rgb, markers = raise_arms_inward()
    return keyed(None, rgb=rgb), markers


def screen(point, root, scale):
    return [round(CENTER + (point[0] - root[0])*scale, 2),
            round(FLOOR + (point[1] - root[1])*scale, 2)]


def position(source, root, scale, dy=0, weight=None, dx=0):
    """Move an extremity while keeping its shoulder/hip attached to the body."""
    ty = (YY/RES-FLOOR)/scale + root[1]
    sy = ty.copy()
    if weight is not None:
        # Invert y' = y + dy*weight(y), then apply the same source-space
        # weight to x. At the hand or boot it is 1; at the joint it is 0.
        for _ in range(9):
            sy = ty - dy*weight(sy)
    sx = (XX/RES-CENTER)/scale + root[0]
    if weight is not None and dx:
        sx = sx - dx*weight(sy)
    return cv2.remap(source, sx.astype('float32'), sy.astype('float32'),
                     cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)


def paint(source, root=FRONT_ROOT, scale=FRONT_SCALE):
    return rig.to_image(position(source, root, scale))


def compose(*layers):
    result = np.zeros_like(layers[0])
    for layer in layers:
        result = rig.over(result, layer)
    return result


def raise_two_arms(source, idle):
    """Bring the wide source hands closer while retaining the matched body."""
    h, w = source.shape[:2]
    yy, xx = np.mgrid[:h,:w].astype('float32')
    t = np.clip((530-yy)/250, 0, 1); t = t*t*(3-2*t)
    # Taper the drawing inward only above the shoulders and lift the hands.
    # Restore the unchanged head over the deformation, then lay the gloves on
    # top so the pose does not gain cut-off or duplicate limbs.
    sx = 400 + (xx-400)/(1-.45*t)
    sy = yy + 40*t
    def warp(a):
        return cv2.remap(a, sx.astype('float32'), sy.astype('float32'),
                         cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    body = warp(source)
    body[:250,275:525] = 0  # Remove the shifted copy of the hair crown.
    head = rig.mask(idle, polys=[[(230,215),(570,215),(570,455),(545,495),
                                  (520,525),(280,525),(255,495),(230,455)]])
    for y in range(485,530):
        head[y] = (head[y].astype('float32') * max(0,(530-y)/45)).astype('uint8')
    head[530:] = 0
    left = [(145,170),(310,170),(310,235),(275,250),(275,320),
            (205,320),(205,270),(145,225)]
    right = [(800-x,y) for x,y in left]
    gloves = warp(rig.mask(source, polys=[left,right]))
    return compose(body, head, gloves)


def level_right_arm(src):
    """Rotate the drawn side-arm exactly level for the horizontal shot.

    The generated key extends the arm ~10 degrees above the shoulder line.
    The beam leaves the palm perfectly horizontally, so the whole arm layer
    is rotated about the shoulder joint until the glove centroid sits at
    shoulder height. Returns the corrected drawing and the palm landmark in
    source coordinates.
    """
    pivot = (560.0, 562.0)          # sleeve/vest junction, measured
    glove = (724.0, 533.0)          # glove centroid, measured
    angle = math.degrees(math.atan2(pivot[1]-glove[1], glove[0]-pivot[0]))
    arm = rig.mask(src, polys=[[(540, 462), (800, 462), (800, 632), (540, 632)]])
    body = src.copy()
    body[462:632, 540:800] = 0
    # Negative angle turns the layer clockwise on screen: the tip drops.
    m = cv2.getRotationMatrix2D(pivot, -angle, 1.0)
    h, w = src.shape[:2]
    leveled = cv2.warpAffine(arm, m, (w, h), flags=cv2.INTER_CUBIC,
                             borderMode=cv2.BORDER_CONSTANT)
    palm = m @ np.array([glove[0], glove[1], 1.0])
    return compose(leveled, body), (round(float(palm[0]), 2), round(float(palm[1]), 2))


def raise_diagonal_arm(src):
    """Rotate the drawn diagonal arm to a near-vertical raise (>=80 deg).

    Vertical-only shooting keeps the diagonal cycle as the one-arm moving
    shot: the painted arm (authored ~59 degrees above level) is cut at the
    sleeve seam and swung about the shoulder joint until the palm sits 86
    degrees above level (user spec: 80 minimum). The arm layer composites over the body so the
    glove reads in front of the hair rather than swallowed behind it.
    Returns the corrected drawing and the palm landmark in source
    coordinates.
    """
    pivot = (545.0, 590.0)          # sleeve/vest junction, measured
    palm = (680.0, 365.0)           # open-palm centroid, authored
    target = math.radians(86.0)
    current = math.atan2(pivot[1]-palm[1], palm[0]-pivot[0])
    degrees = math.degrees(target - current)   # positive lifts the tip
    poly = [(518, 648), (508, 556), (522, 478), (560, 446), (588, 420),
            (584, 296), (640, 258), (724, 262), (776, 300), (772, 422),
            (706, 470), (662, 540), (638, 628), (560, 668)]
    arm = rig.mask(src, polys=[poly])
    body = src.copy()
    m_poly = np.zeros(src.shape[:2], dtype=np.uint8)
    cv2.fillPoly(m_poly, [np.asarray(poly, dtype=np.int32)], 255)
    body[m_poly > 0] = 0
    m = cv2.getRotationMatrix2D(pivot, degrees, 1.0)
    h, w = src.shape[:2]
    lifted = cv2.warpAffine(arm, m, (w, h), flags=cv2.INTER_CUBIC,
                            borderMode=cv2.BORDER_CONSTANT)
    p = m @ np.array([palm[0], palm[1], 1.0])
    return compose(body, lifted), (round(float(p[0]), 2), round(float(p[1]), 2))


def hatch_track(keys, t):
    """Piecewise smoothstep between (time, value) keyframes."""
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1 or (t1, v1) == keys[-1]:
            if t1 <= t0:
                return v1
            p = min(1.0, max(0.0, (t - t0) / (t1 - t0)))
            e = p * p * (3 - 2 * p)
            return v0 + (v1 - v0) * e
    return keys[-1][1]


def hatch_frame(parts, t):
    """Top-hatch mount: one arm throws the latch panel open, the other
    plants on the deck lip and levers the body up and over.

    Baked for a right-side shaft (`climb.side > 0`); the runtime mirrors the
    drawing for the other rail. The engine's transfer path moves the body;
    these frames move only the limbs, scrubbed by the transfer progress.
    """
    body, right_arm, left_leg = parts
    left_arm = np.ascontiguousarray(right_arm[:, ::-1])
    right_leg = np.ascontiguousarray(left_leg[:, ::-1])
    # Screen-right arm opens the latch: up and outboard, then settles as he
    # stands. Screen-left hand plants on the lip; the body rising past it
    # reads as the arm extending downward. Legs tuck, step over, then stand.
    # Amplitudes raised ~1.5x after review: the original throw was lost at
    # gameplay zoom. The latch arm now sweeps clearly overhead and outboard,
    # the plant arm levers further, and the lead leg tucks much higher.
    latch_dy = hatch_track([(0, 60), (.35, -120), (.7, -56), (1, 96)], t)
    latch_dx = hatch_track([(0, 0), (.35, 74), (.7, 46), (1, 4)], t)
    push_dy = hatch_track([(0, 60), (.35, 122), (.75, 204), (1, 112)], t)
    push_dx = hatch_track([(0, 0), (.35, -18), (1, -2)], t)
    lead_leg_dy = hatch_track([(0, -48), (.4, -176), (.75, -18), (1, -40)], t)
    trail_leg_dy = hatch_track([(0, -48), (.4, 2), (.8, -84), (1, -40)], t)
    arm_weight = lambda y: np.clip((405 - y) / 160, 0, 1)
    leg_weight = lambda y: np.clip((y - 590) / 190, 0, 1)
    arm_in = (694 - 330) * .20 / 2
    leg_out = (564 - 460) * .30 / 2
    result = compose(
        position(left_leg, BACK_ROOT, BACK_SCALE, lead_leg_dy, leg_weight, -leg_out),
        position(right_leg, BACK_ROOT, BACK_SCALE, trail_leg_dy, leg_weight, leg_out),
        position(left_arm, BACK_ROOT, BACK_SCALE, push_dy, arm_weight, arm_in + push_dx),
        position(right_arm, BACK_ROOT, BACK_SCALE, latch_dy, arm_weight, -arm_in + latch_dx),
        position(body, BACK_ROOT, BACK_SCALE),
    )
    contacts = {
        'leftHand': {'point': screen((330 + arm_in + push_dx, 164 + push_dy), BACK_ROOT, BACK_SCALE), 'planted': t > .2},
        'rightHand': {'point': screen((694 - arm_in + latch_dx, 164 + latch_dy), BACK_ROOT, BACK_SCALE), 'planted': False},
        'leftFoot': {'point': screen((460 - leg_out, 934 + lead_leg_dy), BACK_ROOT, BACK_SCALE), 'planted': t > .75},
        'rightFoot': {'point': screen((564 + leg_out, 934 + trail_leg_dy), BACK_ROOT, BACK_SCALE), 'planted': False},
    }
    return rig.to_image(result), {'contacts': contacts,
                                  'boots': [contacts['leftFoot']['point'], contacts['rightFoot']['point']]}


def rear_parts():
    src = keyed('climb-back-alt-key.png', collar=True)
    body = rig.mask(src,
        polys=[[(359,74),(635,74),(635,305),(632,343),(625,390),
                (628,530),(660,545),(661,615),(584,616),
                (547,633),(421,620),(413,556),(425,486),(415,389),(402,333)]])
    # Trim the original raised sleeve and bent knee from the stationary torso;
    # their moving replacements are composited behind it below.
    body[260:325,615:] = 0
    body[520:630,640:] = 0
    body[330:500,:415] = 0
    # A continuous high sleeve/glove is mirrored behind the unchanged body;
    # the gold cuffs and hair/pouch remain stable throughout the cycle.
    arm = rig.mask(src, polys=[[(645,104),(746,104),(748,225),(731,293),
                                (720,356),(678,414),(634,455),(591,404),
                                (620,343),(647,284),(654,222)]])
    leg = rig.mask(src, polys=[[(422,548),(529,548),(541,616),(528,707),
                                (522,794),(530,959),(394,959),(390,834),
                                (391,729),(399,640)]])
    return body, arm, leg


def rear_frame(parts, phase, descend=False):
    body, right_arm, left_leg = parts
    left_arm = np.ascontiguousarray(right_arm[:, ::-1])
    right_leg = np.ascontiguousarray(left_leg[:, ::-1])
    wave = math.sin(2*math.pi*phase)
    arm_base = 78 if descend else 60
    left_hand_dy, right_hand_dy = arm_base + 52*wave, arm_base - 52*wave
    left_leg_dy, right_leg_dy = -48-47*wave, -48+47*wave
    arm_weight = lambda y: np.clip((405-y)/160, 0, 1)
    leg_weight = lambda y: np.clip((y-590)/190, 0, 1)
    # Narrow the hand spacing 20% and widen the boot spacing 30%, relative to
    # the original rear drawing's bilateral landmarks. The weights taper the
    # deformation back to zero at the shoulder and hip; the torso is untouched.
    arm_in = (694-330)*.20/2
    leg_out = (564-460)*.30/2
    result = compose(
        position(left_leg, BACK_ROOT, BACK_SCALE, left_leg_dy, leg_weight, -leg_out),
        position(right_leg, BACK_ROOT, BACK_SCALE, right_leg_dy, leg_weight, leg_out),
        position(left_arm, BACK_ROOT, BACK_SCALE, left_hand_dy, arm_weight, arm_in),
        position(right_arm, BACK_ROOT, BACK_SCALE, right_hand_dy, arm_weight, -arm_in),
        position(body, BACK_ROOT, BACK_SCALE),
    )
    contacts = {
        'leftHand': {'point': screen((330+arm_in,164+left_hand_dy), BACK_ROOT, BACK_SCALE), 'planted': False},
        'rightHand': {'point': screen((694-arm_in,164+right_hand_dy), BACK_ROOT, BACK_SCALE), 'planted': False},
        'leftFoot': {'point': screen((460-leg_out,934+left_leg_dy), BACK_ROOT, BACK_SCALE), 'planted': False},
        'rightFoot': {'point': screen((564+leg_out,934+right_leg_dy), BACK_ROOT, BACK_SCALE), 'planted': False},
    }
    return rig.to_image(result), {'contacts': contacts,
                                  'boots': [contacts['leftFoot']['point'], contacts['rightFoot']['point']]}


def fall_parts(idle):
    """Cut the front drawing into torso/head, two arms and two legs."""
    body = rig.mask(idle, polys=[[(180,40),(620,40),(620,560),(545,580),
                                  (540,870),(260,870),(255,580),(180,560)]])
    # Free the sleeve/glove bands so the static torso never pins a copy of
    # the arms over their moving counterparts; the vest edge stays intact.
    body[560:920, :295] = 0
    body[560:920, 505:] = 0
    left_arm = rig.mask(idle, polys=[[(140,545),(305,560),(305,640),(280,760),
                                      (290,920),(155,920),(145,700)]])
    right_arm = rig.mask(idle, polys=[[(800-x,y) for x,y in
                                       [(140,545),(305,560),(305,640),(280,760),
                                        (290,920),(155,920),(145,700)]]])
    left_leg = rig.mask(idle, polys=[[(255,850),(400,855),(395,1250),(195,1250),(225,1030)]])
    right_leg = rig.mask(idle, polys=[[(545,850),(400,855),(405,1250),(605,1250),(575,1030)]])
    return body, left_arm, right_arm, left_leg, right_leg


def spin(layer, pivot, degrees):
    """Rotate a limb cutout about its joint; returns the raster and matrix."""
    m = cv2.getRotationMatrix2D(pivot, degrees, 1.0)
    h, w = layer.shape[:2]
    return cv2.warpAffine(layer, m, (w, h), flags=cv2.INTER_CUBIC,
                          borderMode=cv2.BORDER_CONSTANT), m


def moved(point, m, dx, dy):
    p = m @ np.array([point[0], point[1], 1.0])
    return (float(p[0]) + dx, float(p[1]) + dy)


def fall_frame(parts, phase):
    """Mid-air flail rebuilt from falling references: the torso is the axis.

    The previous cycle only translated the cutouts a few percent of body
    height, which read as barely moving. Reference rules applied here: the
    spine drives the motion (a visible pitch wobble), the arms windmill in
    broad sweeps about the shoulder joints with offset phases so the pose
    never mirrors itself, and the legs bicycle-kick about the hips with a
    clear tuck-and-extend instead of a symmetric scissor shuffle. Limbs now
    truly rotate about their joints (same warp as the level-arm rig), with
    the old tapered translations kept only to carry the hands overhead.
    """
    body, left_arm, right_arm, left_leg, right_leg = parts
    theta = 2*math.pi*phase
    arm_weight = lambda y: np.clip((y-545)/330, 0, 1)
    leg_weight = lambda y: np.clip((y-850)/330, 0, 1)
    # Windmilling arms: ~75-degree sweeps about each shoulder, right leading
    # the left by ~130 degrees; a smaller translation lifts them overhead.
    # Negative degrees swing the screen-left limb outboard, positive the
    # screen-right one (verified against the warp on isolated layers).
    la_rot = -(52 + 62*math.sin(theta))
    ra_rot = 52 + 62*math.sin(theta + 2.3)
    la_dx, la_dy = -22 - 18*math.cos(theta), -84 + 52*math.sin(theta + .7)
    ra_dx, ra_dy = 22 + 18*math.cos(theta + 2.3), -84 - 52*math.sin(theta + 3.0)
    # Bicycle legs: each knee pumps outboard while that leg lifts, opposite
    # phases, so the cycle reads as pedaling rather than a stiff scissor.
    ll_rot = -8 - 24*max(0.0, math.sin(theta + math.pi))
    rl_rot = 8 + 24*max(0.0, math.sin(theta))
    ll_dx, ll_dy = -14 + 12*math.sin(theta), -26 - 78*max(0.0, math.sin(theta + math.pi))
    rl_dx, rl_dy = 14 - 12*math.sin(theta), -26 - 78*max(0.0, math.sin(theta))
    # The torso leads: a slow full-cycle pitch wobble about the chest.
    body_rot = 6.5*math.sin(theta - .8)
    la_layer, la_m = spin(left_arm, (300.0, 570.0), la_rot)
    ra_layer, ra_m = spin(right_arm, (500.0, 570.0), ra_rot)
    ll_layer, ll_m = spin(left_leg, (330.0, 862.0), ll_rot)
    rl_layer, rl_m = spin(right_leg, (470.0, 862.0), rl_rot)
    body_layer, _ = spin(body, (400.0, 660.0), body_rot)
    result = compose(
        position(ll_layer, FRONT_ROOT, FRONT_SCALE, ll_dy, leg_weight, ll_dx),
        position(rl_layer, FRONT_ROOT, FRONT_SCALE, rl_dy, leg_weight, rl_dx),
        position(la_layer, FRONT_ROOT, FRONT_SCALE, la_dy, arm_weight, la_dx),
        position(ra_layer, FRONT_ROOT, FRONT_SCALE, ra_dy, arm_weight, ra_dx),
        position(body_layer, FRONT_ROOT, FRONT_SCALE),
    )
    boots = [screen(moved((285, 1215), ll_m, ll_dx, ll_dy), FRONT_ROOT, FRONT_SCALE),
             screen(moved((515, 1215), rl_m, rl_dx, rl_dy), FRONT_ROOT, FRONT_SCALE)]
    return rig.to_image(result), {'boots': boots}


def clench_fists(src):
    """Shorten the drawn fingers into closed fists (user spec: both fists
    closed in the victory pose; the raised glove's back already faces the
    viewer in the front-view art). The finger rows below each knuckle line
    are vertically compressed 2x toward the knuckles; the rows they vacate
    sample transparent space below the glove."""
    out = src.copy()
    h, w = src.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    # Boxes are bounded to the finger rows only: an open-ended box would
    # squash and duplicate everything below the hand (knees, boots).
    for x0, x1, y0, y1 in ((140, 262, 833, 933), (474, 592, 823, 923)):
        sy = yy.copy()
        box = (xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)
        sy[box] = y0 + (yy[box]-y0)*2.0
        out = np.where(box[..., None],
                       cv2.remap(src, xx, sy, cv2.INTER_CUBIC,
                                 borderMode=cv2.BORDER_CONSTANT), out)
    return np.ascontiguousarray(out)


def victory_frame(parts, t):
    """Stage-clear fist pump, one-shot: crouch, spring, punch, held fist.

    Baked from the same idle front-key cutouts as the fall. The engine
    holds the last frame while `cheerTime` adds its existing bounce, so
    the held fist stays alive without a baked loop.
    """
    body, left_arm, right_arm, left_leg, right_leg = parts
    arm_weight = lambda y: np.clip((y-545)/330, 0, 1)
    tr = lambda keys: hatch_track(keys, t)
    body_dy = tr([(0, 0), (.22, 30), (.42, -14), (.62, 0), (1, 0)])
    # Screen-right arm: wind back slightly, then punch to a near-vertical
    # held fist (positive degrees swing the screen-right limb outboard).
    ra_rot = tr([(0, 0), (.22, -14), (.5, 158), (.68, 148), (1, 150)])
    ra_dy = tr([(0, 0), (.22, 16), (.5, -114), (.68, -102), (1, -104)])
    ra_dx = tr([(0, 0), (.22, -6), (.5, 10), (1, 6)])
    # Screen-left arm clenches back-down for counterpose.
    la_rot = tr([(0, 0), (.22, 10), (.5, -26), (1, -20)])
    la_dy = tr([(0, 0), (.22, 16), (.5, 6), (1, 8)])
    body_rot = tr([(0, 0), (.22, 2.5), (.5, -1.5), (1, -1)])
    # The stance spreads with the punch (user spec: legs wide in the hold):
    # a pure boot-weighted outward slide keeps the soles flat and planted.
    leg_out = tr([(0, 0), (.22, -4), (.5, 60), (1, 58)])
    leg_weight = lambda y: np.clip((y-850)/330, 0, 1)
    la_layer, _ = spin(left_arm, (300.0, 570.0), la_rot)
    ra_layer, ra_m = spin(right_arm, (500.0, 570.0), ra_rot)
    body_layer, _ = spin(body, (400.0, 660.0), body_rot)
    bw = lambda y: np.clip((1000-y)/450, 0, 1)
    result = compose(
        position(left_leg, FRONT_ROOT, FRONT_SCALE, 0, leg_weight, -leg_out),
        position(right_leg, FRONT_ROOT, FRONT_SCALE, 0, leg_weight, leg_out),
        position(la_layer, FRONT_ROOT, FRONT_SCALE, la_dy+body_dy, arm_weight),
        position(body_layer, FRONT_ROOT, FRONT_SCALE, body_dy, bw),
        # The punching arm draws over the body so the fist reads in front
        # of the hair at full raise, matching the reference pose.
        position(ra_layer, FRONT_ROOT, FRONT_SCALE, ra_dy+body_dy, arm_weight, ra_dx),
    )
    fist = moved((515, 955), ra_m, ra_dx, ra_dy+body_dy)
    return rig.to_image(result), {'fist': screen(fist, FRONT_ROOT, FRONT_SCALE),
                                  'boots': [screen((285,1215),FRONT_ROOT,FRONT_SCALE),
                                            screen((515,1215),FRONT_ROOT,FRONT_SCALE)]}


def faint_frame(parts, t):
    """Game-over faint, one-shot: stagger, buckle, sit with hand to head.

    The body slides down into a seat and covers the leg tops (the boots
    stay planted, knees splayed slightly), one glove comes up beside the
    head. The dizzy stars are engine-drawn; the engine holds the last
    frame with a slow sway.
    """
    body, left_arm, right_arm, left_leg, right_leg = parts
    leg_weight = lambda y: np.clip((y-850)/330, 0, 1)
    rigid = lambda y: np.ones_like(y) if hasattr(y, 'shape') else 1.0
    tr = lambda keys: hatch_track(keys, t)
    # Stagger, a short catch, then the drop into the seat.
    body_dy = tr([(0, 0), (.26, 24), (.4, 12), (.7, 234), (1, 230)])
    body_rot = tr([(0, 0), (.26, -3.5), (.7, -6.5), (1, -6)])
    # Boots stay planted; the knees just splay as the body slides down.
    ll_rot = tr([(0, 0), (.4, -6), (.7, -24), (1, -23)])
    rl_rot = tr([(0, 0), (.4, 6), (.7, 24), (1, 23)])
    leg_in = tr([(0, 0), (.4, 4), (.7, 30), (1, 29)])
    # Arms ride the falling shoulders rigidly; the screen-right glove then
    # sweeps up beside the head, the left props toward the ground.
    ra_rot = tr([(0, 0), (.26, 26), (.55, 34), (.85, 170), (1, 167)])
    ra_dx = tr([(0, 0), (.55, 6), (.85, -54), (1, -50)])
    ra_lift = tr([(0, 0), (.85, -6), (1, -8)])
    la_rot = tr([(0, 0), (.26, -26), (.7, -32), (1, -30)])
    la_out = tr([(0, 0), (.7, -14), (1, -13)])
    la_layer, _ = spin(left_arm, (300.0, 570.0), la_rot)
    ra_layer, ra_m = spin(right_arm, (500.0, 570.0), ra_rot)
    ll_layer, _ = spin(left_leg, (330.0, 862.0), ll_rot)
    rl_layer, _ = spin(right_leg, (470.0, 862.0), rl_rot)
    body_layer, _ = spin(body, (400.0, 660.0), body_rot)
    bw = lambda y: np.clip((1000-y)/450, 0, 1)
    result = compose(
        position(ll_layer, FRONT_ROOT, FRONT_SCALE, 0, leg_weight, leg_in),
        position(rl_layer, FRONT_ROOT, FRONT_SCALE, 0, leg_weight, -leg_in),
        position(la_layer, FRONT_ROOT, FRONT_SCALE, body_dy+6, rigid, la_out),
        position(body_layer, FRONT_ROOT, FRONT_SCALE, body_dy, bw),
        # The head-holding arm draws over the body so the glove reads in
        # front of the hair beside the ear.
        position(ra_layer, FRONT_ROOT, FRONT_SCALE, body_dy-ra_lift, rigid, ra_dx),
    )
    head = screen((400, 240+body_dy), FRONT_ROOT, FRONT_SCALE)
    boots = [screen((285+leg_in, 1215), FRONT_ROOT, FRONT_SCALE),
             screen((515-leg_in, 1215), FRONT_ROOT, FRONT_SCALE)]
    return rig.to_image(result), {'head': head, 'boots': boots}


def sheet(frames):
    rows = (len(frames)+3)//4
    image = Image.new('RGBA', (OUT_W*4, OUT_H*rows))
    for i, frame in enumerate(frames):
        image.alpha_composite(frame, ((i%4)*OUT_W, (i//4)*OUT_H))
    buf = io.BytesIO(); image.save(buf, 'WEBP', lossless=True, method=4)
    return buf.getvalue()


def still(image):
    buf = io.BytesIO(); image.save(buf, 'WEBP', lossless=True, method=4)
    return buf.getvalue()


def build():
    animations = {}
    outputs = {}

    def add(name, frames, data, loop):
        path = f'{name}.webp'
        outputs[OUT/path] = sheet(frames) if len(frames)>1 else still(frames[0])
        animations[name] = {'file': path, 'frameCount': len(frames), 'fps': 24,
                            'columns': 4 if len(frames)>1 else 1, 'loop': loop,
                            'rootMotionPerCycle': [0,0], 'frameData': data}

    idle = keyed('idle-front-key.png')
    idle_frames = [rig.full_pose_frame(idle, i/N, FRONT_ROOT, FRONT_SCALE, 'idle')[0] for i in range(N)]
    add('idle', idle_frames, [{} for _ in range(N)], True)

    fall = fall_parts(idle)
    fall_samples = [fall_frame(fall, i/N) for i in range(N)]
    add('fall', [a for a,_ in fall_samples], [b for _,b in fall_samples], True)

    # Both attacks share the new idle's painted head, clothes, foot placement,
    # and color. Approximate palms anchor the existing fixed beam and sparks.
    # The raised-arms key is used as drawn. The old taper warp (raise_two_arms)
    # pinched the gloves together and folded the forearms at the elbows; the
    # straight arms with open hands match the supplied raised-arms reference.
    both, up_hands = shoot_up_key()
    # Diagonal shooting restored (user-confirmed): the one-arm moving shot
    # uses the authored diagonal key as-is (~59 degrees above level), its
    # arm pointing along the 45-degree beam. raise_diagonal_arm (the 86-deg
    # vertical-only variant) and level_right_arm are retained for reference;
    # the horizontal cycle is still not baked or shipped.
    diagonal, diag_palm = keyed('shoot-diagonal-key.png'), (680.0, 365.0)
    for name, src, palm, hands in [
        ('shoot-up', both, (400,210), up_hands),
        ('shoot-diagonal', diagonal, diag_palm, [diag_palm]),
    ]:
        frames, data = [], []
        for i in range(N):
            image, point = rig.full_pose_frame(src, i/N, FRONT_ROOT, FRONT_SCALE, 'shot', palm)
            frames.append(image)
            # The minor recoil displacement is included in the palm returned
            # by full_pose_frame; use it also for both individual hand markers.
            base = screen(palm, FRONT_ROOT, FRONT_SCALE)
            adjusted = [[round(screen(p,FRONT_ROOT,FRONT_SCALE)[0] + point[0]-base[0],2),
                         round(screen(p,FRONT_ROOT,FRONT_SCALE)[1] + point[1]-base[1],2)] for p in hands]
            data.append({'palm': point, 'hands': adjusted})
        add(name, frames, data, False)

    rear = rear_parts()
    for name, down in [('climb', False), ('descend', True)]:
        samples = [rear_frame(rear, i/N, down) for i in range(N)]
        add(name, [a for a,_ in samples], [b for _,b in samples], True)
    middle, middle_data = rear_frame(rear, .25, False)
    add('ladder-mid', [middle], [middle_data], False)

    # Scrubbed by the engine's 0.6 s top-hatch transfer rather than played
    # at a fixed rate; twelve keyposes cover the latch push and the mount.
    HATCH = 12
    hatch_samples = [hatch_frame(rear, i / (HATCH - 1)) for i in range(HATCH)]
    add('hatch', [a for a, _ in hatch_samples], [b for _, b in hatch_samples], False)

    for name, file, root, scale, palm, hands in [
        ('turn-front', 'turn-front-key.png', (400,1246), 452/1028, None, None),
        ('turn-back', 'turn-back-key.png', (400,1256), 452/1036, None, None),
        ('raise-both', 'raise-both-key.png', (400,1257), 452/1039, (400,480), [(370,480),(430,480)]),
    ]:
        image = paint(keyed(file), root, scale)
        data = {'palm': screen(palm,root,scale) if palm else None,
                'hands': [screen(p,root,scale) for p in hands] if hands else None}
        add(name, [image], [data], False)
    meta = {'version': 2, 'cell': {'width':W,'height':H}, 'anchor': {'x':CENTER,'y':FLOOR},
            'resolution': RES,
            'notes': ['Independent generated pose approximations; accepted walk remains unchanged.',
                      'Coordinates are logical 384x640 units; cells render at double density with 48 baked frames per cycle.',
                      'Climbing and descent use a raster cutout rig with approximate, not tracked, rung contacts.',
                      'Rear spacing: hands 20% closer and boots 30% wider than the original drawing, tapered at shoulder/hip.',
                      'The fall flail is a front-key cutout deformation, not hand-drawn in-betweens.',
                      'The horizontal shot levels the generated side-arm key about the shoulder joint.',
                      'The 12-frame hatch mount is scrubbed by the engine transfer, baked for a right-side shaft.',
                      'Still-key transitions and inferred palms/boots require playtest and artistic review.'],
            'animations': animations}
    outputs[OUT/'metadata.json'] = (json.dumps(meta,indent=2)+'\n').encode()
    return outputs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    mismatch = []
    for path, data in build().items():
        if args.check:
            if not path.is_file() or path.read_bytes() != data:
                mismatch.append(str(path.relative_to(ROOT)))
        else:
            path.parent.mkdir(parents=True,exist_ok=True); path.write_bytes(data)
            print(f'{path.relative_to(ROOT)}: {len(data):,} bytes')
    if mismatch:
        parser.exit(1,'Matched pose outputs differ: '+', '.join(mismatch)+'\n')
    if args.check: print('Matched action and transition pack matches its source.')


if __name__ == '__main__':
    main()
