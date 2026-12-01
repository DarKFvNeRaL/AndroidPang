"""Raster helpers used by the current matched-character pose generator.

These preserve the prior study's math without depending on old prototype art.
All landmark/anchor math stays in the original 384 x 640 logical cell space;
`RES` only multiplies the rendered pixel density of the output cells.
"""
import math
import cv2
import numpy as np
from PIL import Image, ImageDraw

# Logical cell space (coordinates, pivots, landmarks).
CELL_W, CELL_H = 384, 640
CX, GROUND = 192., 590.
# Rendered output density: 2 doubles every output cell to 768 x 1280 while
# keeping every recorded coordinate in the logical 384 x 640 space.
RES = 2
OUT_W, OUT_H = CELL_W * RES, CELL_H * RES

def mask(img, polys=(), rects=()):
    h, w = img.shape[:2]
    out = Image.new('L', (w, h)); d = ImageDraw.Draw(out)
    for p in polys: d.polygon(p, fill=255)
    for r in rects: d.rectangle(r, fill=255)
    a = np.asarray(out, dtype=np.float32) / 255
    return (img.astype(np.float32) * a[..., None]).round().astype(np.uint8)


def screen(point, root, scale):
    return np.array([CX + (point[0]-root[0])*scale,
                     GROUND + (point[1]-root[1])*scale], dtype=float)


def over(dst, src):
    aa = src[:, :, 3:4].astype(np.float32) / 255
    return np.clip(src.astype(np.float32) + dst.astype(np.float32) * (1-aa), 0, 255).round().astype(np.uint8)


def to_image(src):
    a = src[:, :, 3:4].astype(np.float32)
    rgb = np.where(a > 0, src[:, :, :3].astype(np.float32) * 255 / np.maximum(a, 1), 0)
    return Image.fromarray(np.concatenate((np.clip(rgb, 0, 255).astype('uint8'), src[:, :, 3:4]), axis=2), 'RGBA')


def full_pose_frame(source, phase, root, scale, kind='idle', palm=None):
    """Subtle single-drawing breathing/recoil; not an arm-raise transition.

    Renders at RES x density; the returned palm stays in logical units.
    """
    yy, xx = np.mgrid[:OUT_H, :OUT_W].astype(np.float32)
    sy = (yy/RES-GROUND)/scale + root[1]
    sx = (xx/RES-CX)/scale + root[0]
    if kind == 'idle':
        # One slow, full breath per loop; the runtime plays the cycle over
        # about three seconds. A slight sway and shoulder drop accompany the
        # chest rise so the pose reads alive rather than mechanically bobbed.
        dx = 3*math.sin(2*math.pi*phase)
        dy = 3*math.sin(2*math.pi*phase)
    else:
        # Quick anticipation/return with a short settling tail, no translucent
        # frame blending or baked projectile; this stays on the held pose.
        t = phase
        impulse = math.exp(-4*t)*math.sin(7*math.pi*t)
        dx = 3*impulse; dy = 8*impulse
    weight = np.clip((1000-sy)/450, 0, 1)
    # Cubic sampling keeps the doubled-density cells crisp when the warp
    # upsamples the painted source; saturate casting clamps any overshoot.
    out = cv2.remap(source, (sx-dx*weight).astype(np.float32), (sy-dy*weight).astype(np.float32),
                    cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    point = None
    if palm is not None:
        weight_p = np.clip((1000-palm[1])/450, 0, 1)
        point = screen((palm[0]+dx*weight_p, palm[1]+dy*weight_p), root, scale).round(2).tolist()
    return to_image(out), point
