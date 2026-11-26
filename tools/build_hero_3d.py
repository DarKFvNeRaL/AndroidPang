"""Bake Marco's three animation states from the rigged GLB into one atlas.

States, all posed on the same 41-joint humanoid rig so he never changes costume
or style between them:

  run   -- the authored walk clip, sampled across its 1.04 s and (because the
           seam is only 0.05 off) looped. Game speed drives the frame index.
  idle  -- the clip frozen on a two-feet-down frame, with a breathing cycle
           driven onto the spine and chest so it is real bone motion.
  shoot -- root turned to face away from the camera with the arms raised and the
           rifle vertical, which is the only shooting direction in this game.

Everything is rendered at 4x the game size, given a dark silhouette outline, and
downscaled once. That ordering is what keeps him readable at 56 px.
"""
import sys
import numpy as np
from PIL import Image

sys.path.insert(0, __file__.rsplit('/', 2)[0] + '/tools')
from marco_gun import (load_gun, pose_arms, hand_offset, gun_world, transform,
                       AIM_UP)
from marco3d import (Rig, rasterise, alpha_composite_outline, trim_to_cell,
                     load_glb, accessor, quat_from_axis)

import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'art')
OUT = os.path.join(ROOT, 'web', 'assets')

FAST = '--fast' in sys.argv
SS = 1 if FAST else 2        # CELL already exceeds the drawn size
CELL = 128                   # baked cell; he is drawn at heroSize on screen
RUN_FRAMES = 8
IDLE_FRAMES = 6
SHOOT_FRAMES = 4


def texture_of(js, bn):
    im = js.get('images') or []
    if not im:
        return None
    bv = js['bufferViews'][im[0]['bufferView']]
    off = bv.get('byteOffset', 0)
    data = bn[off:off + bv['byteLength']]
    tmp = '/tmp/_marco_tex.png'
    open(tmp, 'wb').write(data)
    return np.array(Image.open(tmp).convert('RGB'))


def yaw(rig, angle, node_name='Armature'):
    """Override the root node's rotation with a Y-axis turn."""
    i = rig.name.index(node_name)
    return {i: (None, quat_from_axis((0, 1, 0), angle), None)}


def breathe(rig, amount, base_rots):
    """Chest rise, composed ON TOP of the pose.

    Overwriting a spine bone's rotation replaces the pose instead of adding to
    it -- the spine already carries most of the upper body's orientation, so
    setting it to a small X rotation pointed him at the floor. Multiplying the
    extra rotation onto the existing one adds the breath without discarding the
    stance.
    """
    out = {}
    for nm, k in (('Spine1', 0.5), ('Spine2', 1.0)):
        if nm in rig.name:
            i = rig.name.index(nm)
            base = base_rots.get(i, rig.rest_r[i])
            out[i] = (None, _mul_quat(base, quat_from_axis((1, 0, 0), amount * k)), None)
    return out


def _mul_quat(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz])


def raise_arms(rig, side_view):
    """Arms overhead, rifle vertical.

    The rotation axes were measured, not guessed: rotating RightArm about X by
    +1.5 rad lifts the right hand from y=0.77 to y=1.57 (overhead); the Z and Y
    axes just swing it sideways. The forearms bend so the two hands meet above
    the head where the rifle grip belongs.
    """
    out = {}
    for nm, axis, ang in (
            ('RightArm', (1, 0, 0), 1.50),
            ('LeftArm', (1, 0, 0), 1.50),
            ('RightForeArm', (1, 0, 0), 0.45),
            ('LeftForeArm', (1, 0, 0), 0.45),
            ('Spine2', (1, 0, 0), -0.08)):
        if nm in rig.name:
            out[rig.name.index(nm)] = (None, quat_from_axis(axis, ang), None)
    return out


CAM = {}


def camera_for(rig, tex, poses, view, with_gun=True):
    """One camera for every frame of a state, from the union of its bboxes.

    Deriving framing per frame makes him jitter and jump as his bounds change
    mid-stride; the camera must be fixed for the whole clip.
    """
    U, V = (0, 1) if view == 'front' else (2, 1)
    lo_u = lo_v = 1e9
    hi_u = hi_v = -1e9
    for tr, ro, extra in poses:
        if with_gun:
            merged = dict(extra or {})
            merged.update(pose_arms(rig, ro))
            glob = rig.global_matrices(tr, ro, None, merged)
            pos, _ = rig.skin(glob)
            gp, _, _, _ = GUN
            gw = gun_world(glob, hand_offset(rig, glob), rig.name.index('RightHand'))
            pos = np.vstack([pos, transform(gp, gw)])
        else:
            glob = rig.global_matrices(tr, ro, None, extra)
            pos, _ = rig.skin(glob)
        lo_u = min(lo_u, pos[:, U].min()); hi_u = max(hi_u, pos[:, U].max())
        lo_v = min(lo_v, pos[:, V].min()); hi_v = max(hi_v, pos[:, V].max())
    cu = (lo_u + hi_u) / 2
    cv = (lo_v + hi_v) / 2
    # The rasteriser draws into a CELL*SS canvas, so the camera scale must fill
    # THAT, not the final cell. Fitting to the final size and then downscaling
    # the whole canvas shrank him a second time -- he came out 21 px tall in a
    # 64 px cell and read as a dark blob in game.
    return (cu, cv, (CELL * SS) / max(hi_v - lo_v, 1e-6) * 0.94)


GUN = None   # (positions, uvs, tris, texture) loaded once in main()


def frame(rig, tex, trans=None, rots=None, extra=None, view='side', cam=None,
          gun_pose=None, aim_up=False):
    """Render one cell.  gun_pose, when given, is the arm overrides + gun
    offset for this frame, so the rifle is baked into the same image as the
    body instead of being drawn as a separate sprite."""
    if gun_pose is not None:
        arm_extra, = gun_pose
        merged = dict(extra or {})
        merged.update(arm_extra)
        extra = merged
    glob = rig.global_matrices(trans, rots, None, extra)
    pos, nrm = rig.skin(glob)
    big = CELL * SS
    tris = rig.idx
    uvs = rig.uv
    textures = [tex]
    tri_tex = np.zeros(len(tris), dtype=np.int64)
    if gun_pose is not None and GUN is not None:
        gpos, guv, gtris, gtex = GUN
        hi = rig.name.index('RightHand')
        if aim_up:
            world = gun_world(glob, hand_offset(rig, glob, aim=AIM_UP,
                                                aim_at=(glob[hi][0, 3], glob[hi][1, 3], 0.0)), hi)
        else:
            world = gun_world(glob, hand_offset(rig, glob), hi)
        gworld = transform(gpos, world)
        pos = np.vstack([pos, gworld])
        tris = np.vstack([tris, gtris + len(pos) - len(gworld)])
        uvs = np.vstack([uvs, guv])
        tri_tex = np.concatenate([tri_tex, np.ones(len(gtris), dtype=np.int64)])
        textures = [tex, gtex]
    img, hit = rasterise(pos, nrm if gun_pose is None else np.pad(nrm, ((0, len(pos) - len(nrm)), (0, 0))),
                         tris, big, big, uv=uvs, view=view, min_area=0.0008, cam=cam,
                         textures=textures, tri_tex=tri_tex)
    if not hit.any():
        raise RuntimeError('empty render')
    img, alpha = alpha_composite_outline(img, hit, thick=max(1, SS - 1))
    rgba = np.dstack([np.clip(img, 0, 1) ** (1 / 2.2) * 255, alpha]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA').resize((CELL, CELL), Image.LANCZOS)
    return np.array(im)


def main():
    global GUN
    js, bn = load_glb(os.path.join(OUT, 'hero_walk.glb'))
    rig = Rig(os.path.join(OUT, 'hero_walk.glb'))
    tex = texture_of(js, bn)
    GUN = load_gun(os.path.join(OUT, 'gun.glb'))
    print('gun loaded:', len(GUN[0]), 'verts')
    span = rig.t1 - rig.t0

    cells = []
    poses = {}

    # ---- RUN: the authored clip, arms overridden into a two-handed hold so
    # the rifle rides the right hand through the whole stride.
    rp = []
    for k in range(RUN_FRAMES):
        tr, ro, sc = rig.pose_at(rig.t0 + span * k / RUN_FRAMES)
        rp.append((tr, ro, None))
    poses['run'] = (rp, 'side', True)

    # ---- IDLE: hold a stance, then breathe on the bones
    # The stance frame is chosen by measurement: at t0 the feet are 0.19
    # apart, the most together in the clip. Every other phase has him
    # mid-stride, which would make the idle look like a frozen walk.
    tr, ro, sc = rig.pose_at(rig.t0)
    ip = []
    for k in range(IDLE_FRAMES):
        ph = 2 * np.pi * k / IDLE_FRAMES
        ip.append((tr, ro, breathe(rig, 0.045 * np.sin(ph), dict(ro))))
    poses['idle'] = (ip, 'front', True)

    # ---- SHOOT: turned away, arms up, rifle vertical
    sp = []
    for k in range(SHOOT_FRAMES):
        lean = 0.06 * (k / max(1, SHOOT_FRAMES - 1))
        extra = yaw(rig, np.pi)
        extra.update(raise_arms(rig, False))
        sp.append((tr, ro, extra))
    poses['shoot'] = (sp, 'front', 'up')

    # ---- STATIC: one pose, no animation, tiled into every cell.
    if os.environ.get('STATIC'):
        tr, ro, sc = rig.pose_at(rig.t0)
        just = [(tr, ro, None)]
        cam = camera_for(rig, tex, just, 'side', with_gun=True)
        cell = frame(rig, tex, tr, ro, None, view='side', cam=cam,
                     gun_pose=(pose_arms(rig, ro),))
        n = RUN_FRAMES + IDLE_FRAMES + SHOOT_FRAMES
        cells = [cell] * n
        arr = np.dstack(cells)
        mask = (arr[:, :, 3] > 128).any(axis=1)
        ys = np.where(mask)[0]
        print(f'  figure spans rows {ys.min()}..{ys.max()} of {CELL}')
        atlas = Image.new('RGBA', (CELL * n, CELL), (0, 0, 0, 0))
        for i, c in enumerate(cells):
            atlas.alpha_composite(Image.fromarray(c, 'RGBA'), (i * CELL, 0))
        atlas.save(os.path.join(ART, 'hero3d-atlas.png'))
        atlas.save(os.path.join(OUT, 'hero-3d.webp'), 'WEBP', quality=92,
                   method=6, exact=True)
        print(f'wrote {OUT}/hero-3d.webp {atlas.size} (STATIC: no animation)')
        return

    for name in ('run', 'idle', 'shoot'):
        plist, view, armed = poses[name]
        cam = camera_for(rig, tex, plist, view, with_gun=bool(armed))
        for k, (p_tr, p_ro, p_extra) in enumerate(plist):
            cells.append(frame(rig, tex, p_tr, p_ro, p_extra,
                              view=view, cam=cam,
                              gun_pose=(pose_arms(rig, p_ro),) if armed else None,
                              aim_up=(armed == 'up')))
            print(f'  {name} {k + 1}/{len(plist)}', flush=True)

    # Measured, not assumed: report the figure's bbox in the cell so the game
    # can draw the cell at a size that puts heroSize of figure on screen.
    arr = np.dstack([np.array(c) for c in cells])
    mask = (arr[:, :, 3] > 128).any(axis=1)     # rows occupied by any cell
    ys = np.where(mask)[0]
    print(f'  figure spans rows {ys.min()}..{ys.max()} of {CELL}')
    atlas = Image.new('RGBA', (CELL * len(cells), CELL), (0, 0, 0, 0))
    for i, c in enumerate(cells):
        atlas.alpha_composite(Image.fromarray(c, 'RGBA'), (i * CELL, 0))
    atlas.save(os.path.join(ART, 'hero3d-atlas.png'))
    atlas.save(os.path.join(OUT, 'hero-3d.webp'), 'WEBP', quality=92,
               method=6, exact=True)
    print(f'wrote {OUT}/hero-3d.webp {atlas.size} '
          f'({RUN_FRAMES} run, {IDLE_FRAMES} idle, {SHOOT_FRAMES} shoot)')


if __name__ == '__main__':
    main()
