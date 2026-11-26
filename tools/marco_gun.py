"""Attach gun.glb to the walking rig's right hand, bone-accurate.

The gun has no skeleton -- it is a static mesh with the barrel running along its
local +X.  Baking it into the walk frames therefore means:

  1. posing the arms into a two-handed hold (the walk clip swings them, which is
     wrong for a rifle), and
  2. computing a single constant offset from the RightHand bone, then applying
     that offset to the hand's matrix on every frame.

Because the offset is constant, the gun tracks the bone exactly -- it cannot
drift or detach between frames, and no per-frame work beyond one matrix
multiply is needed.

Gun mesh facts: bbox x -0.90..0.90, y -0.29..0.29, z -0.086..0.086.  Barrel is
+X and the pistol grip sits at about (-0.082, -0.233, -0.011).
"""

import numpy as np

from marco3d import load_glb, quat_from_axis

GUN_GRIP = np.array([-0.082, -0.233, -0.011])
GUN_SCALE = 0.42   # full length ~1.8 units would be taller than he is

# Where the hands sit in world space while holding the rifle.
HAND_AIM = (-0.20, 1.04, -0.28)

# Arms: right hand to the grip, left hand under the fore-end.  Values derived
# from the rig's own bone axes; RightArm +X swings the upper arm forward and
# down, LeftArm is the mirrored sign.
ARM_POSE = {
    'RightArm': (-0.20, 0.0, -1.20),
    'LeftArm': (-1.60, 0.0, 1.20),
}


def load_gun(path):
    """Return (positions, uvs, triangles, texture_rgb) for the gun mesh."""
    js, bn = load_glb(path)

    def acc(i):
        a = js['accessors'][i]
        bv = js['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        comp = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1}[a['type']]
        dt = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]
        raw = np.frombuffer(bn, dtype=dt, count=a['count'] * comp, offset=off)
        return raw.reshape(a['count'], comp)

    prim = js['meshes'][0]['primitives'][0]
    pos = acc(prim['attributes']['POSITION']).astype(np.float64)
    uv = acc(prim['attributes']['TEXCOORD_0']).astype(np.float64)
    tris = acc(prim['indices']).astype(np.int64).ravel().reshape(-1, 3)

    from PIL import Image
    import io
    img = js['images'][0]
    bv = js['bufferViews'][img['bufferView']]
    off = bv.get('byteOffset', 0)
    tex = np.array(Image.open(io.BytesIO(bn[off:off + bv['byteLength']])).convert('RGB'))
    return pos, uv, tris, tex


def pose_arms(rig, base_rots):
    """Override the four arm bones so the hands close on a rifle.

    Composed onto whatever the walk clip produced, so the shoulders keep the
    clip's motion instead of snapping to a rigid offset.
    """
    extra = {}
    for name, (rx, ry, rz) in ARM_POSE.items():
        if name not in rig.name:
            continue
        i = rig.name.index(name)
        base = base_rots.get(i, rig.rest_r[i])
        # replace the local rotation outright: the walk clip's arm swing is
        # precisely what we are removing.
        q = _euler_to_quat(rx, ry, rz)
        extra[i] = (None, q, None)
    return extra


def _euler_to_quat(x, y, z):
    qx = np.array([np.sin(x / 2), 0, 0, np.cos(x / 2)])
    qy = np.array([0, np.sin(y / 2), 0, np.cos(y / 2)])
    qz = np.array([0, 0, np.sin(z / 2), np.cos(z / 2)])
    return _mul(_mul(qx, qy), qz)


def _mul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return np.array([
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz])


AIM_FORWARD = np.array([[0.0, 0.0, 1.0],
                        [0.0, 1.0, 0.0],
                        [-1.0, 0.0, 0.0]])
# Barrel straight up: gun local +X -> world +Y.
AIM_UP = np.array([[0.0, 0.0, -1.0],
                   [1.0, 0.0, 0.0],
                   [0.0, -1.0, 0.0]])


def hand_offset(rig, mats, bone='RightHand', aim=None, aim_at=None):
    """Constant gun-in-hand transform, from the hand's world matrix.

    The barrel is aimed along world -Z (the direction the hero faces) with the
    gun's own +Y kept upright, so the rifle reads correctly from the side.
    """
    i = rig.name.index(bone)
    hand = mats[i]

    # Aim in WORLD space, not hand space: the rifle should point where he faces
    # regardless of how the wrist happens to be twisted. World -Z is forward,
    # +Y up, so the barrel goes along -Z and the gun's own +Y stays upright.
    aim = AIM_FORWARD if aim is None else aim
    at = np.array(HAND_AIM if aim_at is None else aim_at)

    target = np.eye(4)
    target[:3, :3] = aim * GUN_SCALE
    target[:3, 3] = at - aim.dot(GUN_GRIP) * GUN_SCALE
    return np.linalg.inv(hand) @ target


def gun_world(mats, offset, idx):
    return mats[idx] @ offset


def transform(pos, world):
    """Apply a 4x4 to the gun's vertices."""
    return pos @ world[:3, :3].T + world[:3, 3]
