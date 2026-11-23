"""Bake Yamcha's title-screen cut-out from the raw `white_mesh.glb` upload.

The upload is a 10,000-vertex point cloud with no faces, no normals and no UVs,
so it cannot go through the sculpt renderer the hero and Kika use, and there is
nothing to texture. This script turns it into a flat title sprite:

  1. splat the points into a footprint, close the gaps into a silhouette
  2. splat the front-most depth per pixel and fill the holes by Voronoi
  3. read the shading off that height field, so the form comes from the scan
     itself rather than from invented proportions
  4. lay the coat markings on in mesh space, where they follow the body

Output is one transparent WebP of Yamcha standing, which is how he waits on the
quay in the title screen next to Kika.

The scan carries a stray hairline rod below the belly; `drop_scan_artifact`
removes it.

Usage: python3 tools/yamcha_title.py
"""
import json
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

SIZE = 820                      # render resolution before downsizing
PAD = 0.02                      # fraction of SIZE left clear around the dog
COAT = (0.80, 0.47, 0.23)       # tan coat
MARK = (0.96, 0.92, 0.86)       # white blaze, chest and socks
KEY = np.array([-0.45, 0.72, 0.52])     # warm key, upper left, slightly front
RIM = np.array([0.72, 0.28, -0.60])     # cool rim from behind right
SKY = np.array([0.50, 0.68, 0.90])
WARM = np.array([1.00, 0.96, 0.88])
SIGMA = 7.0                     # height-field smoothing, in pixels
SLOPE = 3.0                     # how fast a step in depth reads as a tilt


def load_points(path=SRC):
    """Read POSITION out of the GLB's first mesh primitive."""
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
                         offset=start).reshape(-1, 3)


def drop_scan_artifact(points):
    """The scan carries a stray hairline rod below the belly.

    Points on a thin isolated strand are nearly collinear with their own
    neighbours, so drop the low-residual ones that also sit in the rod's box.
    The two front legs share that box but have real thickness, so they stay.
    """
    tree = cKDTree(points)
    _, idx = tree.query(points, k=10)
    residual = np.empty(len(points))
    for i, near in enumerate(idx):
        q = points[near] - points[near].mean(0)
        ev = np.maximum(np.linalg.eigvalsh(q.T @ q / len(q)), 1e-15)
        residual[i] = np.sqrt(ev[0] + ev[1])     # scatter off the best-fit line
    drop = ((residual < 0.012)
            & (points[:, 0] > -0.55) & (points[:, 0] < 0.15)
            & (points[:, 1] < -0.42))
    print(f'  dropped {drop.sum()} scan-artifact points')
    return points[~drop]


def footprint(points):
    """Project to the view plane and build the silhouette plus a depth field."""
    x, y, z = points[:, 0], points[:, 1], points[:, 2]
    pad = SIZE * PAD
    x0, x1, y0, y1 = x.min(), x.max(), y.min(), y.max()
    scale = (SIZE - 2 * pad) / (x1 - x0)
    w = SIZE
    h = int((y1 - y0) * scale + 2 * pad)
    px = np.clip(((x - x0) * scale + pad).astype(int), 0, w - 1)
    py = np.clip(((y1 - y) * scale + pad).astype(int), 0, h - 1)

    # Silhouette: splat a disc per point, then close the sample gaps.
    r = 7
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
    cover = cv2.morphologyEx(cover, cv2.MORPH_CLOSE, np.ones((13, 13), np.uint8))
    cover = cv2.morphologyEx(cover, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    _, labels, stats, _ = cv2.connectedComponentsWithStats(cover, 8)
    cover = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    cover = cv2.morphologyEx(cover, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    flood = cover.copy()
    cv2.floodFill(flood, np.zeros((h + 2, w + 2), np.uint8), (0, 0), 1)
    cover = cover | (1 - flood)                  # fill enclosed holes

    # Depth: front-most sample per pixel, holes filled by nearest neighbour.
    depth = np.full((h, w), np.inf)
    np.minimum.at(depth, (py, px), -z)           # camera looks down +z
    known = np.isfinite(depth)
    nearest = ndimage.distance_transform_edt(~known, return_distances=False,
                                            return_indices=True)
    depth = ndimage.gaussian_filter(ndimage.median_filter(depth[tuple(nearest)], 5),
                                    SIGMA)
    return cover, depth, (px, py, h, w)


def shade(cover, depth, frame, points):
    """Lambert key plus a cool rim, read off the height field."""
    px, py, h, w = frame
    gy, gx = np.gradient(depth)
    normal = np.stack([-gx * SLOPE, gy * SLOPE, np.ones_like(depth)])
    normal /= np.maximum(np.linalg.norm(normal, axis=0, keepdims=True), 1e-6)
    flat = normal.reshape(3, -1)
    key = np.clip(np.tensordot(KEY / np.linalg.norm(KEY), flat, axes=1),
                  0, 1).reshape(h, w)
    rim = np.clip(np.tensordot(RIM / np.linalg.norm(RIM), flat, axes=1),
                  0, 1).reshape(h, w)

    rgb = (np.array(COAT)[:, None, None] * (0.30 + 0.92 * key)
           * WARM[:, None, None] + SKY[:, None, None] * rim * 0.12)

    def stamp(mask, blur):
        m = np.zeros((h, w), np.float32)
        m[py[mask], px[mask]] = 1.0
        m = cv2.GaussianBlur(m, (0, 0), blur)
        return m / max(m.max(), 1e-6)

    chest = stamp((points[:, 1] > -0.05) & (points[:, 1] < 0.45)
                  & (points[:, 2] > 0.26), 18)
    muzzle = stamp((points[:, 1] > 0.40) & (points[:, 2] > 0.30), 11)
    blaze = stamp((points[:, 1] > 0.56) & (points[:, 1] < 0.86)
                  & (points[:, 2] > 0.26), 7)
    paws = stamp(points[:, 1] < -0.72, 9)
    white = np.clip(chest + muzzle * 0.95 + blaze * 0.55 + paws * 0.90, 0, 1)

    lit = (np.array(MARK)[:, None, None] * (0.44 + 0.80 * key)
           * WARM[:, None, None] + SKY[:, None, None] * 0.07)
    return rgb * (1 - white[None]) + lit * white[None], cover


def save(rgb, cover, path=OUT):
    h, w = cover.shape
    out = np.zeros((h, w, 4), np.uint8)
    out[..., :3] = (np.clip(rgb, 0, 1).transpose(1, 2, 0) * 255).astype(np.uint8)
    out[..., 3] = (cv2.GaussianBlur(cover.astype(np.float32), (0, 0), 0.9) * 255
                   ).astype(np.uint8)
    art = Image.fromarray(out, 'RGBA')
    art = art.crop(art.getbbox())
    art.thumbnail((640, 640), Image.Resampling.LANCZOS)
    art.save(path, lossless=True, quality=92, method=6)
    print(f'wrote {path.relative_to(ROOT)}  {art.size[0]}x{art.size[1]}  '
          f'{path.stat().st_size / 1024:.0f} KB')


def main():
    print(f'reading {SRC.name}')
    points = load_points()
    print(f'  {len(points)} vertices')
    points = drop_scan_artifact(points)
    cover, depth, frame = footprint(points)
    rgb, cover = shade(cover, depth, frame, points)
    save(rgb, cover)


if __name__ == '__main__':
    main()
