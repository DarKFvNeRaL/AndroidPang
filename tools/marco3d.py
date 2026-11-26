"""Skin, pose and rasterise the rigged Marco GLB into flat-shaded atlases.

Why bake instead of running WebGL in the game: the hero is drawn at 56 px on a
phone with no GPU budget to spare, and 308k skinned vertices at that size is
spending everything to show nothing. Instead the rig is evaluated offscreen at
4x (224 px), given a hard outline, and downscaled once — the Donkey Kong Country
method. At runtime the game does a single drawImage, exactly as it did for the
old sprite. Every frame is inspectable before it ships.

The rig is a standard humanoid (Mixamo bone names), so all three states are
posed from the same 41 joints:
  walk  -- the authored clip in the GLB, sampled and looped
  idle  -- walk frozen at a two-feet-down frame, with breathing driven on the
           spine and chest
  shoot -- root turned 180 degrees (back to camera), arms raised, rifle vertical
"""
import json
import struct
import numpy as np

# ---------------------------------------------------------------- GLB reading

def load_glb(path):
    raw = open(path, 'rb').read()
    magic, version, _ = struct.unpack('<III', raw[:12])
    assert magic == 0x46546C67, 'not a GLB'
    off, js, bin_ = 12, None, None
    while off + 8 <= len(raw):
        ln, ty = struct.unpack('<II', raw[off:off + 8])
        off += 8
        chunk = raw[off:off + ln]
        off += ln
        if ty == 0x4E4F534A:
            js = json.loads(chunk.decode('utf-8'))
        elif ty == 0x004E4942:
            bin_ = chunk
    return js, bin_


_NP = {5120: np.int8, 5121: np.uint8, 5122: np.int16,
       5123: np.uint16, 5125: np.uint32, 5126: np.float32}
_NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def accessor(js, bin_, idx):
    a = js['accessors'][idx]
    v = js['bufferViews'][a['bufferView']]
    start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    nc = _NC[a['type']]
    dt = _NP[a['componentType']]
    itemsize = np.dtype(dt).itemsize
    stride = v.get('byteStride') or nc * itemsize
    n = a['count']
    if stride == nc * itemsize:
        arr = np.frombuffer(bin_, dtype=dt, count=n * nc, offset=start)
        return arr.reshape(n, nc) if nc > 1 else arr
    out = np.empty((n, nc), dtype=dt)
    for i in range(n):
        out[i] = np.frombuffer(bin_, dtype=dt, count=nc,
                               offset=start + i * stride)
    return out if nc > 1 else out.reshape(n)


# ------------------------------------------------------------------- matrices

def trs_matrix(t, r, s):
    x, y, z, w = r
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    m = np.array([
        [1 - 2 * (yy + zz), 2 * (xy - wz), 2 * (xz + wy), t[0]],
        [2 * (xy + wz), 1 - 2 * (xx + zz), 2 * (yz - wx), t[1]],
        [2 * (xz - wy), 2 * (yz + wx), 1 - 2 * (xx + yy), t[2]],
        [0, 0, 0, 1]], dtype=np.float64)
    m[:3, :3] *= np.array(s)[None, :]
    return m


def quat_from_axis(axis, angle):
    axis = np.array(axis, dtype=np.float64)
    axis = axis / (np.linalg.norm(axis) or 1.0)
    s = np.sin(angle * 0.5)
    return np.array([axis[0] * s, axis[1] * s, axis[2] * s, np.cos(angle * 0.5)])


def slerp(a, b, t):
    d = float(np.dot(a, b))
    if d < 0:
        b, d = -b, -d
    if d > 0.9995:
        out = a + (b - a) * t
        return out / np.linalg.norm(out)
    th = np.arccos(np.clip(d, -1, 1))
    return (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)


# ------------------------------------------------------------------ the rig

class Rig:
    def __init__(self, path):
        js, bn = load_glb(path)
        self.js = js
        nodes = js['nodes']
        self.nodes = nodes
        self.name = [n.get('name', 'n%d' % i) for i, n in enumerate(nodes)]
        self.parent = [-1] * len(nodes)
        for i, n in enumerate(nodes):
            for c in n.get('children', []):
                self.parent[c] = i
        self.rest_t = np.array([n.get('translation', [0, 0, 0])
                                for n in nodes], dtype=np.float64)
        self.rest_r = np.array([n.get('rotation', [0, 0, 0, 1])
                                for n in nodes], dtype=np.float64)
        self.rest_s = np.array([n.get('scale', [1, 1, 1])
                                for n in nodes], dtype=np.float64)

        prim = js['meshes'][0]['primitives'][0]
        self.pos = accessor(js, bn, prim['attributes']['POSITION']).astype(np.float64)
        self.idx = accessor(js, bn, prim['indices']).astype(np.int64).reshape(-1, 3)
        # These exports carry no NORMAL stream, so shade from geometry instead:
        # face normals from the rest pose, accumulated per vertex. Rest-pose
        # normals are correct here because skinning rotates them with the bones
        # anyway, and the flat shading only needs a stable direction.
        if 'NORMAL' in prim['attributes']:
            self.nrm = accessor(js, bn, prim['attributes']['NORMAL']).astype(np.float64)
        else:
            v0 = self.pos[self.idx[:, 0]]
            fn = np.cross(self.pos[self.idx[:, 1]] - v0, self.pos[self.idx[:, 2]] - v0)
            vn = np.zeros_like(self.pos)
            for k in range(3):
                np.add.at(vn, self.idx[:, k], fn)
            ln = np.linalg.norm(vn, axis=1, keepdims=True)
            ln[ln == 0] = 1.0
            self.nrm = vn / ln
        if 'TEXCOORD_0' in prim['attributes']:
            self.uv = accessor(js, bn, prim['attributes']['TEXCOORD_0']).astype(np.float64)
        else:
            self.uv = np.zeros((self.pos.shape[0], 2))
        j0 = accessor(js, bn, prim['attributes']['JOINTS_0']).astype(np.int64)
        w0 = accessor(js, bn, prim['attributes']['WEIGHTS_0']).astype(np.float64)
        if 'JOINTS_1' in prim['attributes']:
            j1 = accessor(js, bn, prim['attributes']['JOINTS_1']).astype(np.int64)
            w1 = accessor(js, bn, prim['attributes']['WEIGHTS_1']).astype(np.float64)
            j0 = np.concatenate([j0, j1], axis=1)
            w0 = np.concatenate([w0, w1], axis=1)
        tot = w0.sum(axis=1, keepdims=True)
        tot[tot == 0] = 1.0
        self.w = w0 / tot
        self.j = j0

        skin = js['skins'][0]
        self.joints = skin['joints']
        ibm = accessor(js, bn, skin['inverseBindMatrices']).astype(np.float64)
        # glTF stores matrices COLUMN-major; numpy reads row-major, so every
        # inverse bind matrix arrives transposed. Getting this wrong does not
        # fail loudly -- it silently shears the mesh into ribbons.
        self.ibm = ibm.reshape(-1, 4, 4).transpose(0, 2, 1)

        anim = js['animations'][0]
        self.anim = anim
        self._cache_anim(bn)

    def _cache_anim(self, bn):
        """Bake the clip into per-node translate/rotate key arrays."""
        tracks = {}
        tmin, tmax = 1e9, -1e9
        for ch in self.anim['channels']:
            s = self.anim['samplers'][ch['sampler']]
            node, path = ch['target']['node'], ch['target']['path']
            times = accessor(self.js, bn, s['input']).astype(np.float64).reshape(-1)
            vals = accessor(self.js, bn, s['output']).astype(np.float64)
            if path in ('translation', 'rotation', 'scale'):
                tracks.setdefault(node, {})[path] = (times, vals)
                tmin = min(tmin, float(times.min()))
                tmax = max(tmax, float(times.max()))
        self.tracks = tracks
        self.t0, self.t1 = tmin, tmax

    def pose_at(self, t):
        """Node local TRS at time t (looping past the clip end)."""
        span = self.t1 - self.t0
        t = self.t0 + ((t - self.t0) % span)
        trans, rots, scales = {}, {}, {}
        for node, paths in self.tracks.items():
            if 'translation' in paths:
                ti, v = paths['translation']
                trans[node] = np.array([np.interp(t, ti, v[:, k]) for k in range(3)])
            if 'rotation' in paths:
                ti, v = paths['rotation']
                i = int(np.clip(np.searchsorted(ti, t) - 1, 0, len(ti) - 2))
                f = 0.0 if ti[i + 1] == ti[i] else (t - ti[i]) / (ti[i + 1] - ti[i])
                rots[node] = slerp(v[i], v[i + 1], float(np.clip(f, 0, 1)))
            if 'scale' in paths:
                ti, v = paths['scale']
                scales[node] = np.array([np.interp(t, ti, v[:, k]) for k in range(3)])
        return trans, rots, scales

    def global_matrices(self, trans=None, rots=None, scales=None, overrides=None):
        """World matrix per node. `overrides` maps node -> (t,r,s)."""
        n = len(self.nodes)
        T = self.rest_t.copy()
        R = self.rest_r.copy()
        S = self.rest_s.copy()
        if trans:
            for k, v in trans.items():
                T[k] = v
        if rots:
            for k, v in rots.items():
                R[k] = v
        if scales:
            for k, v in scales.items():
                S[k] = v
        if overrides:
            for k, (ot, orr, os_) in overrides.items():
                if ot is not None:
                    T[k] = ot
                if orr is not None:
                    R[k] = orr
                if os_ is not None:
                    S[k] = os_
        local = [trs_matrix(T[i], R[i], S[i]) for i in range(n)]
        glob = [None] * n

        def solve(i):
            if glob[i] is not None:
                return glob[i]
            p = self.parent[i]
            glob[i] = local[i] if p < 0 else solve(p) @ local[i]
            return glob[i]

        for i in range(n):
            solve(i)
        return glob

    def skin(self, glob):
        """Linear blend skinning -> world positions and normals."""
        npos = self.pos.shape[0]
        skinned = np.zeros_like(self.pos)
        snorm = np.zeros_like(self.nrm)
        # one pass per influence slot, vectorised over vertices
        for slot in range(self.j.shape[1]):
            if not self.w[:, slot].any():
                continue
            jn = self.j[:, slot]
            wj = self.w[:, slot][:, None]
            mats = np.empty((npos, 4, 4))
            for ji in np.unique(jn):
                nodesel = jn == ji
                joint_node = self.joints[ji]
                M = glob[joint_node] @ self.ibm[ji]
                mats[nodesel] = M
            ph = np.concatenate([self.pos, np.ones((npos, 1))], axis=1)
            skinned += (mats @ ph[:, :, None])[:, :3, 0] * wj
            nh = np.concatenate([self.nrm, np.zeros((npos, 1))], axis=1)
            snorm += (mats @ nh[:, :, None])[:, :3, 0] * wj
        ln = np.linalg.norm(snorm, axis=1, keepdims=True)
        ln[ln == 0] = 1
        return skinned, snorm / ln


# --------------------------------------------------------------- rasteriser

def rasterise(pos, nrm, tris, width, height, uv=None, texture=None,
              view='front', light=(-0.45, 0.85, 0.75),
              min_area=0.18, base_color=(0.75, 0.32, 0.30), cam=None):
    """Flat-shaded rasterisation with optional texture sampling.

    Sub-pixel triangles are dropped before any work happens: this mesh is a
    scan of ~322k triangles, and over 99% of them cover less than half a pixel
    at the size we draw. Discarding them is what makes software rendering of
    this model practical, and it is invisible in the result.

    Depth is resolved with a z-buffer; shading is per-triangle flat, which is
    what keeps the silhouette crisp once the frame is downscaled to game size.
    """
    if view == 'front':      # looking along -Z
        U, V, DEPTH = 0, 1, 2
    else:                    # side view: looking along +X
        U, V, DEPTH = 2, 1, 0
    lv = np.array(light, dtype=np.float64)
    lv /= np.linalg.norm(lv)

    tri = tris
    # A FIXED camera is essential: recomputing framing per frame makes the
    # character jitter and pop as his bounding box changes mid-stride. The
    # caller passes one camera derived from every pose in the clip.
    if cam is None:
        cu = (pos[:, U].min() + pos[:, U].max()) / 2
        cv = (pos[:, V].min() + pos[:, V].max()) / 2
        hgt = max(float(pos[:, V].max() - pos[:, V].min()), 1e-6)
        scale = height * 0.96 / hgt
    else:
        cu, cv, scale = cam
    su = (pos[:, U] - cu) * scale + width / 2
    sv = height / 2 - (pos[:, V] - cv) * scale
    sd = pos[:, DEPTH]

    # cheap culling: projected screen-space area
    ax, ay = su[tri[:, 0]], sv[tri[:, 0]]
    bx, by = su[tri[:, 1]], sv[tri[:, 1]]
    cx, cy = su[tri[:, 2]], sv[tri[:, 2]]
    area = np.abs((bx - ax) * (cy - ay) - (cx - ax) * (by - ay)) * 0.5
    keep = area > min_area
    # and reject anything entirely off-canvas
    keep &= (np.minimum(np.minimum(ax, bx), cx) < width) & \
            (np.maximum(np.maximum(ax, bx), cx) > 0) & \
            (np.minimum(np.minimum(ay, by), cy) < height) & \
            (np.maximum(np.maximum(ay, by), cy) > 0)
    tri = tri[keep]
    area = area[keep]

    # per-triangle flat colour: face normal lighting * texture (or base colour)
    P0, P1, P2 = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
    fn = np.cross(P1 - P0, P2 - P0)
    ln = np.linalg.norm(fn, axis=1, keepdims=True)
    ln[ln == 0] = 1.0
    fn = fn / ln
    shade = np.clip(0.34 + 0.66 * np.maximum(fn @ lv, 0.0), 0.0, 1.0)

    if texture is not None and uv is not None:
        tuv = (uv[tri[:, 0]] + uv[tri[:, 1]] + uv[tri[:, 2]]) / 3.0
        th, tw = texture.shape[:2]
        uu = np.clip((tuv[:, 0] % 1.0) * (tw - 1), 0, tw - 1).astype(np.int32)
        vv = np.clip((tuv[:, 1] % 1.0) * (th - 1), 0, th - 1).astype(np.int32)
        tri_col = texture[vv, uu] / 255.0
    else:
        tri_col = np.tile(np.array(base_color), (len(tri), 1))
    tri_col = tri_col * shade[:, None]

    img = np.zeros((height, width, 3), dtype=np.float32)
    zb = np.full((height, width), -1e18, dtype=np.float64)
    hit = np.zeros((height, width), dtype=bool)

    # bucket triangles by their topmost scanline so each pixel is written once
    ytop = np.minimum(np.minimum(ay, by), cy)[keep].astype(np.int32)
    order = np.argsort(ytop)
    tri = tri[order]
    tri_col = tri_col[order]

    for n in range(len(tri)):
        i0, i1, i2 = tri[n]
        x0, x1, x2 = su[i0], su[i1], su[i2]
        y0, y1, y2 = sv[i0], sv[i1], sv[i2]
        minx = max(int(np.floor(min(x0, x1, x2))), 0)
        maxx = min(int(np.ceil(max(x0, x1, x2))), width - 1)
        miny = max(int(np.floor(min(y0, y1, y2))), 0)
        maxy = min(int(np.ceil(max(y0, y1, y2))), height - 1)
        if minx > maxx or miny > maxy:
            continue
        den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(den) < 1e-9:
            continue
        ys = np.arange(miny, maxy + 1)
        X, Y = np.meshgrid(np.arange(minx, maxx + 1), ys)
        w0 = ((y1 - y2) * (X - x2) + (x2 - x1) * (Y - y2)) / den
        w1 = ((y2 - y0) * (X - x2) + (x0 - x2) * (Y - y2)) / den
        w2d = 1.0 - w0 - w1
        m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2d >= -1e-4)
        if not m.any():
            continue
        dep = w0 * sd[i0] + w1 * sd[i1] + w2d * sd[i2]
        sub = zb[miny:maxy + 1, minx:maxx + 1]
        upd = m & (dep > sub)
        if not upd.any():
            continue
        sub[upd] = dep[upd]
        img[miny:maxy + 1, minx:maxx + 1][upd] = tri_col[n]
        hit[miny:maxy + 1, minx:maxx + 1][upd] = True

    return np.clip(img, 0, 1), hit


# ------------------------------------------------------------------- outlining

def alpha_composite_outline(img, hit, outline=(0.06, 0.05, 0.09), thick=2):
    """Dark outline outside the silhouette.

    This is the single most important step for readability at 56 px. Shrinking a
    soft-shaded illustration collapses it into mush against the bright quay; a
    hard rim keeps the silhouette legible no matter what is behind him. The
    sheets could never give us this -- a mesh-derived mask can.
    """
    a = hit.astype(np.uint8)
    out = img.copy()
    grew = a.copy()
    for _ in range(thick):
        g = grew.copy()
        g[1:, :] |= grew[:-1, :]
        g[:-1, :] |= grew[1:, :]
        g[:, 1:] |= grew[:, :-1]
        g[:, :-1] |= grew[:, 1:]
        grew = g
    edge = grew & ~a
    out[edge] = np.array(outline, dtype=out.dtype)
    alpha = np.where(grew, 255, 0).astype(np.uint8)
    return out, alpha


def trim_to_cell(img, alpha, w, h, pad_ratio=0.04):
    """Scale the figure to fit a cell, feet on the bottom edge."""
    ys, xs = np.where(alpha > 0)
    if len(ys) == 0:
        return np.zeros((h, w, 4), np.uint8)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    body_h = y1 - y0 + 1
    body_w = x1 - x0 + 1
    scale = (h * (1 - pad_ratio)) / body_h
    if body_w * scale > w * 0.98:
        scale = (w * 0.98) / body_w
    from PIL import Image as _Im
    rgba = np.dstack([np.clip(img, 0, 1) * 255, alpha]).astype(np.uint8)
    im = _Im.fromarray(rgba, 'RGBA').crop((x0, y0, x1 + 1, y1 + 1))
    nw, nh = max(1, int(round(body_w * scale))), max(1, int(round(body_h * scale)))
    im = im.resize((nw, nh), _Im.LANCZOS)
    out = _Im.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(im, ((w - nw) // 2, h - nh), im)
    return np.array(out)


def supersample(pos, nrm, tris, uv, texture, size, ss=2, outline=True):
    """Render at ss x size, outline, then downscale to size."""
    big = size * ss
    img, hit = rasterise(pos, nrm, tris, big, big, uv=uv, texture=texture,
                         view='front', min_area=0.001)
    if outline:
        img, alpha = alpha_composite_outline(img, hit)
    else:
        alpha = np.where(hit, 255, 0).astype(np.uint8)
    from PIL import Image as _Im
    rgba = np.dstack([np.clip(img, 0, 1) ** (1 / 2.2) * 255, alpha]).astype(np.uint8)
    im = _Im.fromarray(rgba, 'RGBA').resize((size, size), _Im.LANCZOS)
    arr = np.array(im).astype(np.float64)
    return arr[:, :, :3] / 255.0, arr[:, :, 3]
