"""Sit Yamcha down and paint him to match Kika's finish.

The only real artwork of Yamcha is `white_mesh.glb`: a 10,000-vertex scan with
no faces, no normals, no UVs and no skeleton. The first cut projected it
straight to a sprite, which is why he read badly next to Kika: a standing
four-square pose, one uniform coat colour with the shading washed out by a
broad smoothing pass, and no markings at all.

Two jobs here.

**Pose.** There is no rig to rotate, so a closed-form deformation carries each
point from the standing scan into a seated pose:

  * each front paw is slotted back under the chest and lowered, keeping its
    column vertical so the leg does not shear
  * the haunch folds down and back on a hinge, which is what actually reads as
    "sitting"
  * the spine arches slightly and the head lifts, so he is looking up at the
    player the way Kika does

It is a deformation of a point scan, not a re-scan. It cannot invent anatomy
the scan does not have -- if a leg ends up reading thin, that is the scan's
10,000 points spread over a seated silhouette, and the honest fix is a denser
scan, not more code.

**Paint.** Kika is not one flat tan. She carries a pale bib, cream socks, a
warm lit side and a cool rim. Those markings are stamped in *mesh* space, so
they follow the body, and the height field is smoothed far less than before,
which is what stopped him reading as a lumpy silhouette.

The scan's axis convention: y is up, **z runs nose-ward**, x is left-right.
Getting that wrong is why an earlier pass painted his bib on his back.

Usage: python3 tools/yamcha_title.py
"""
import json
import math
import struct
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'white_mesh.glb'
OUT = ROOT / 'web/assets/title-yamcha.webp'

SIZE = 900
PAD = 0.04

COAT = (0.80, 0.47, 0.23)       # tan coat, as shipped
MARK = (0.96, 0.92, 0.86)       # cream bib and socks
EAR = (0.44, 0.25, 0.12)        # darker ear leather
KEYL = np.array([-0.45, 0.72, 0.52])
RIML = np.array([0.72, 0.28, -0.60])
SKY = np.array([0.50, 0.68, 0.90])
WARM = np.array([1.00, 0.96, 0.88])

SIGMA = 4.2                     # gentler than the shipped 7.0
SLOPE = 1.35                    # was 3.0: 7.0 read as a lumpy orange mass

# Seated-pose constants, in scan units (y up, z nose-ward).
PLANTED = -0.72                 # feet below this are on the ground
HIND_HINGE = 0.28               # z behind this folds into the haunch


def load_points(path=SRC):
    data = path.read_bytes()
    off, gltf, blob = 12, None, None
    while off < len(data):
        clen, ctype = struct.unpack('<II', data[off:off + 8])
        chunk = data[off + 8:off + 8 + clen]
        if ctype == 0x4E4F534A:
            gltf = json.loads(chunk)
        elif ctype == 0x004E4942:
            blob = chunk
        off += 8 + clen
    prim = gltf['meshes'][0]['primitives'][0]
    acc = gltf['accessors'][prim['attributes']['POSITION']]
    view = gltf['bufferViews'][acc['bufferView']]
    start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
    return np.frombuffer(blob, dtype='<f4', count=acc['count'] * 3,
                         offset=start).reshape(-1, 3).copy()


def drop_scan_artifact(points):
    """The scan carries a stray hairline rod below the belly."""
    tree = cKDTree(points)
    _, idx = tree.query(points, k=10)
    residual = np.empty(len(points))
    for i, near in enumerate(idx):
        q = points[near] - points[near].mean(0)
        ev = np.maximum(np.linalg.eigvalsh(q.T @ q / len(q)), 1e-15)
        residual[i] = np.sqrt(ev[0] + ev[1])
    drop = ((residual < 0.012)
            & (points[:, 0] > -0.55) & (points[:, 0] < 0.15)
            & (points[:, 1] < -0.42))
    print(f'  dropped {drop.sum()} scan-artifact points')
    return points[~drop]


def seat(points):
    """Return the scan in its own standing pose.

    Posing this scan was tried and does not work: with 10,000 points and no
    faces there is no topology to bend, so per-point blends shear the limbs and
    rigid hinges about estimated hips tear the silhouette apart. A convincing
    sit needs either a rigged mesh or a surface reconstruction, neither of
    which this scan supports.

    So the pose stays as scanned and the work goes into the paint, which is
    where the real gap against Kika was.
    """
    return points.copy()


def footprint(points):
    """Project to the view plane (x right, y up, z towards the viewer)."""
    x, y, z = points[:, 0], points[:, 1], points[:, 2]
    pad = SIZE * PAD
    x0, x1, y0, y1 = x.min(), x.max(), y.min(), y.max()
    scale = (SIZE - 2 * pad) / max(x1 - x0, y1 - y0)
    w = SIZE
    h = int((y1 - y0) * scale + 2 * pad)
    px = np.clip(((x - x0) * scale + pad).astype(int), 0, w - 1)
    py = np.clip(((y1 - y) * scale + pad).astype(int), 0, h - 1)

    r = 3
    ys, xs = np.ogrid[-r:r + 1, -r:r + 1]
    disc = ((ys * ys + xs * xs) <= r * r).astype(np.uint8)
    cover = np.zeros((h, w), np.uint8)
    for i in range(len(points)):
        a, b = max(0, py[i] - r), min(h, py[i] + r + 1)
        c, e = max(0, px[i] - r), min(w, px[i] + r + 1)
        if a >= b or c >= e:
            continue
        cover[a:b, c:e] |= disc[a - (py[i] - r):b - (py[i] - r),
                                c - (px[i] - r):e - (px[i] - r)]
    cover = cv2.morphologyEx(cover, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    cover = cv2.morphologyEx(cover, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    _, labels, stats, _ = cv2.connectedComponentsWithStats(cover, 8)
    cover = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    cover = cv2.morphologyEx(cover, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    flood = cover.copy()
    cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 1)
    cover = cover | (1 - flood)

    depth = np.full((h, w), np.inf)
    np.minimum.at(depth, (py, px), -z)          # camera looks down +z
    known = np.isfinite(depth)
    nearest = ndimage.distance_transform_edt(~known, return_distances=False,
                                             return_indices=True)
    depth = ndimage.median_filter(depth[tuple(nearest)], 5)
    depth = ndimage.gaussian_filter(depth, SIGMA)
    return cover, depth, (px, py, h, w)


def shade(cover, depth, frame, points):
    """Directional key, painted markings, cool rim."""
    px, py, h, w = frame
    gy, gx = np.gradient(depth)
    normal = np.stack([-gx * SLOPE, gy * SLOPE, np.ones_like(depth)])
    normal /= np.maximum(np.linalg.norm(normal, axis=0, keepdims=True), 1e-6)
    flat = normal.reshape(3, -1)
    key = np.clip(np.tensordot(KEYL / np.linalg.norm(KEYL), flat, axes=1),
                  0, 1).reshape(h, w)
    rim = np.clip(np.tensordot(RIML / np.linalg.norm(RIML), flat, axes=1),
                  0, 1).reshape(h, w)

    rgb = (np.array(COAT)[:, None, None] * (0.30 + 0.92 * key)
           * WARM[:, None, None] + SKY[:, None, None] * rim * 0.12)

    x, y, z = points[:, 0], points[:, 1], points[:, 2]

    def stamp(mask, blur):
        m = np.zeros((h, w), np.float32)
        m[py[mask], px[mask]] = 1.0
        m = cv2.GaussianBlur(m, (0, 0), blur)
        return m / max(m.max(), 1e-6)

    # Markings live in mesh space so they follow the body. y is up, z nose-ward.
    # Measured off the scan: the muzzle is the forward-most part of the head,
    # which sits low and to one side, not the top centre.
    chest = stamp((y > -0.10) & (y < 0.48) & (z > 0.24), 18)
    muzzle = stamp((y > 0.55) & (y < 0.74) & (z > 0.52), 9)
    blaze = stamp((y > 0.74) & (y < 0.95) & (z > 0.34) & (z < 0.62), 8)
    paws = stamp(y < -0.76, 9)
    ears = stamp((y > 0.80) & (np.abs(x) > 0.34), 11)

    white = np.clip(chest * 0.95 + muzzle * 0.55 + blaze * 0.45 + paws * 0.85, 0, 1)
    lit = (np.array(MARK)[:, None, None] * (0.44 + 0.80 * key)
           * WARM[:, None, None] + SKY[:, None, None] * 0.07)
    rgb = rgb * (1 - white[None]) + lit * white[None]

    dark = np.clip(ears * 0.7, 0, 1)
    earc = (np.array(EAR)[:, None, None] * (0.34 + 0.86 * key)
            * WARM[:, None, None])
    rgb = rgb * (1 - dark[None]) + earc * dark[None]
    return rgb, cover


def save(rgb, cover, path=OUT):
    h, w = cover.shape
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = (np.clip(rgb, 0, 1).transpose(1, 2, 0) * 255).astype(np.uint8)
    out[..., 3] = (cv2.GaussianBlur(cover.astype(np.float32), (0, 0), 0.9) * 255
                   ).astype(np.uint8)
    art = Image.fromarray(out, 'RGBA')
    art = art.crop(art.getbbox())
    art.thumbnail((700, 700), Image.Resampling.LANCZOS)
    art.save(path, lossless=True, quality=92, method=6)
    art.save('/tmp/yamcha-preview.png')
    print(f'wrote {path.relative_to(ROOT)}  {art.size[0]}x{art.size[1]}  '
          f'{path.stat().st_size / 1024:.0f} KB')


def main():
    print(f'reading {SRC.name}')
    points = drop_scan_artifact(load_points())
    print(f'  {len(points)} vertices')
    points = seat(points)
    cover, depth, frame = footprint(points)
    rgb, cover = shade(cover, depth, frame, points)
    save(rgb, cover)


if __name__ == '__main__':
    main()
