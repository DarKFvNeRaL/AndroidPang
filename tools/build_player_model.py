"""Weld the arena.ai player GLB and write the runtime asset.

The source mesh is exported with every triangle split, so it has ~1.5M
vertices for ~500k triangles.  Welding identical vertex records (position,
normal, UV, joints and weights) keeps the exact look and animations while
cutting the geometry to roughly the source model's vertex count.
"""
import argparse
import gzip
import json
import struct
from array import array
from pathlib import Path

import numpy as np
import fast_simplification as fs
from fast_simplification.replay import replay_simplification

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
ARCHIVE = WEB / 'assets/walking-model.glb.gz'
DESCRIPTOR = WEB / 'walking-model-data.js'

COMP = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4,
         'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
CTYPE = {5120: 'b', 5121: 'B', 5122: 'h', 5123: 'H', 5125: 'I', 5126: 'f'}


def read_glb(path):
    raw = Path(path).read_bytes()
    magic, version, total = struct.unpack_from('<4sII', raw, 0)
    if magic != b'glTF' or version != 2 or total != len(raw):
        raise ValueError('Not a complete glTF 2 GLB')
    offset = 12
    jlen, jtype = struct.unpack_from('<I4s', raw, offset)
    offset += 8
    if jtype != b'JSON':
        raise ValueError('Missing JSON chunk')
    document = json.loads(raw[offset:offset + jlen])
    offset += jlen
    blen, btype = struct.unpack_from('<I4s', raw, offset)
    offset += 8
    if btype != b'BIN\0':
        raise ValueError('Missing BIN chunk')
    return document, raw[offset:offset + blen]


def accessor_bytes(document, binary, index):
    accessor = document['accessors'][index]
    if 'sparse' in accessor:
        raise ValueError('Sparse accessors are unsupported')
    view = document['bufferViews'][accessor['bufferView']]
    element = COMP[accessor['componentType']] * NCOMP[accessor['type']]
    stride = view.get('byteStride', element)
    base = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    count = accessor['count']
    if stride == element:
        return binary[base:base + count * element]
    out = bytearray(count * element)
    for i in range(count):
        out[i * element:(i + 1) * element] = binary[base + i * stride:
                                                    base + i * stride + element]
    return bytes(out)


def add_view(out, views, data, target=None):
    while len(out) % 4:
        out.append(0)
    view = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
    if target is not None:
        view['target'] = target
    views.append(view)
    out.extend(data)
    return len(views) - 1


def add_accessor(out, views, accessors, component, count, kind, data,
                 min_=None, max_=None, normalized=False, target=None):
    view = add_view(out, views, data, target)
    accessor = {'bufferView': view, 'componentType': component,
                'count': count, 'type': kind}
    if normalized:
        accessor['normalized'] = True
    if min_ is not None:
        accessor['min'] = min_
    if max_ is not None:
        accessor['max'] = max_
    accessors.append(accessor)
    return len(accessors) - 1


def weld_primitive(document, binary):
    mesh = document['meshes'][0]
    if len(mesh['primitives']) != 1:
        raise ValueError('Expected one primitive')
    primitive = mesh['primitives'][0]
    attributes = primitive['attributes']
    order = list(attributes)
    data = {name: accessor_bytes(document, binary, index)
            for name, index in attributes.items()}
    sizes = {name: COMP[document['accessors'][index]['componentType']] *
             NCOMP[document['accessors'][index]['type']]
             for name, index in attributes.items()}
    count = document['accessors'][attributes['POSITION']]['count']
    for name in order:
        if len(data[name]) != count * sizes[name]:
            raise ValueError('Attribute size mismatch: ' + name)

    # The arena exporter writes one normal per triangle.  Weld on the remaining
    # attributes (position, UV, joints, weights) and rebuild smooth normals, so
    # UV seams and separate parts stay separate without 1.5M duplicate vertices.
    key_names = [name for name in order if name != 'NORMAL']
    lookup = {}
    remap = array('I', [0]) * count
    welded = {name: bytearray() for name in order}
    for vertex in range(count):
        key = b''.join(data[name][vertex * sizes[name]:(vertex + 1) * sizes[name]]
                       for name in key_names)
        target = lookup.get(key)
        if target is None:
            target = len(lookup)
            lookup[key] = target
            for name in key_names:
                welded[name].extend(data[name][vertex * sizes[name]:
                                               (vertex + 1) * sizes[name]])
        remap[vertex] = target

    source = document['accessors'][primitive['indices']]
    indices = array(CTYPE[source['componentType']])
    indices.frombytes(accessor_bytes(document, binary, primitive['indices']))
    new_indices = array('I', (remap[index] for index in indices))

    if 'NORMAL' in order:
        position = array('f')
        position.frombytes(bytes(welded['POSITION']))
        normal = array('f', [0.0]) * (len(lookup) * 3)
        for i in range(0, len(new_indices), 3):
            a, b, c = new_indices[i], new_indices[i + 1], new_indices[i + 2]
            ax, ay, az = position[3 * a:3 * a + 3]
            bx, by, bz = position[3 * b:3 * b + 3]
            cx, cy, cz = position[3 * c:3 * c + 3]
            ux, uy, uz = bx - ax, by - ay, bz - az
            vx, vy, vz = cx - ax, cy - ay, cz - az
            nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            for vertex in (a, b, c):
                normal[3 * vertex] += nx
                normal[3 * vertex + 1] += ny
                normal[3 * vertex + 2] += nz
        for vertex in range(len(lookup)):
            x, y, z = normal[3 * vertex:3 * vertex + 3]
            length = (x * x + y * y + z * z) ** .5
            if length > 1e-12:
                normal[3 * vertex] = x / length
                normal[3 * vertex + 1] = y / length
                normal[3 * vertex + 2] = z / length
        welded['NORMAL'] = bytearray(normal.tobytes())

    return primitive, order, attributes, welded, new_indices, len(lookup), count


def decimate(welded, indices, target_triangles):
    """Reduce the welded mesh with quadric edge collapses.

    The camera shows the player at 76 px, so roughly 80k triangles are visually
    identical to half a million and cost a fraction of the skinning work. Open
    borders (UV seams and separate parts) are preserved so the rifle never
    blends into the body, and skin/UV attributes follow the collapse history.
    """
    points = np.frombuffer(bytes(welded['POSITION']), dtype='<f4').astype(np.float64).reshape(-1, 3)
    faces = np.asarray(indices, dtype=np.int32).reshape(-1, 3)
    _, _, collapses = fs.simplify(points, faces, target_count=target_triangles,
                                  agg=10.0, preserve_border=True,
                                  return_collapses=True)
    points, faces, mapping = replay_simplification(points, faces, collapses)
    count = len(points)
    if len(mapping) != len(welded['POSITION']) // 12 or mapping.max() >= count:
        raise ValueError('Decimated skin mapping is inconsistent')

    # Stable sort keeps the lowest original index as the representative of each
    # collapsed cluster, so a joint/weight pair always stays together.
    order = np.argsort(mapping, kind='stable')
    starts = np.searchsorted(mapping[order], np.arange(count))
    first = order[starts]

    uv = np.frombuffer(bytes(welded['TEXCOORD_0']), dtype='<f4').astype(np.float64).reshape(-1, 2)
    sums = np.zeros((count, 2), dtype=np.float64)
    np.add.at(sums, mapping, uv)
    counts = np.diff(np.append(starts, len(order)))
    new_uv = (sums / counts[:, None]).astype('<f4')

    joints = np.frombuffer(bytes(welded['JOINTS_0']), dtype=np.uint8).reshape(-1, 4)[first]
    weights = np.frombuffer(bytes(welded['WEIGHTS_0']), dtype='<f4').reshape(-1, 4)[first]

    normal = np.zeros((count, 3), dtype=np.float64)
    e1 = points[faces[:, 1]] - points[faces[:, 0]]
    e2 = points[faces[:, 2]] - points[faces[:, 0]]
    cross = np.cross(e1, e2)
    for corner in range(3):
        np.add.at(normal, faces[:, corner], cross)
    length = np.linalg.norm(normal, axis=1)
    normal[length > 1e-12] /= length[length > 1e-12, None]

    welded['POSITION'] = bytearray(points.astype('<f4').tobytes())
    welded['TEXCOORD_0'] = bytearray(new_uv.tobytes())
    welded['JOINTS_0'] = bytearray(joints.tobytes())
    welded['WEIGHTS_0'] = bytearray(weights.astype('<f4').tobytes())
    welded['NORMAL'] = bytearray(normal.astype('<f4').tobytes())
    return array('I', faces.ravel()), count


def build(source, target_triangles=None):
    document, binary = read_glb(source)
    primitive, order, attributes, welded, indices, welded_count, old_count = \
        weld_primitive(document, binary)
    if target_triangles:
        indices, welded_count = decimate(welded, indices, target_triangles)

    out = bytearray()
    views = []
    accessors = []
    mapped = {}
    geometry = set(attributes.values()) | {primitive['indices']}

    for index, accessor in enumerate(document['accessors']):
        if index in geometry:
            continue
        mapped[index] = add_accessor(
            out, views, accessors, accessor['componentType'], accessor['count'],
            accessor['type'], accessor_bytes(document, binary, index),
            accessor.get('min'), accessor.get('max'),
            accessor.get('normalized', False))

    for name in order:
        accessor = document['accessors'][attributes[name]]
        mapped[attributes[name]] = add_accessor(
            out, views, accessors, accessor['componentType'], welded_count,
            accessor['type'], bytes(welded[name]), None, None,
            accessor.get('normalized', False), 34962)

    position = accessors[mapped[attributes['POSITION']]]
    values = array('f')
    values.frombytes(bytes(welded['POSITION']))
    xs, ys, zs = values[0::3], values[1::3], values[2::3]
    position['min'] = [min(xs), min(ys), min(zs)]
    position['max'] = [max(xs), max(ys), max(zs)]

    mapped[primitive['indices']] = add_accessor(
        out, views, accessors, 5125, len(indices), 'SCALAR',
        indices.tobytes(), None, None, False, 34963)

    for skin in document.get('skins', []):
        if 'inverseBindMatrices' in skin:
            skin['inverseBindMatrices'] = mapped[skin['inverseBindMatrices']]
    for animation in document.get('animations', []):
        for sampler in animation.get('samplers', []):
            sampler['input'] = mapped[sampler['input']]
            sampler['output'] = mapped[sampler['output']]

    for image in document.get('images', []):
        view = document['bufferViews'][image['bufferView']]
        start = view.get('byteOffset', 0)
        image['bufferView'] = add_view(out, views,
                                       binary[start:start + view['byteLength']])

    for name in order:
        primitive['attributes'][name] = mapped[attributes[name]]
    primitive['indices'] = mapped[primitive['indices']]

    while len(out) % 4:
        out.append(0)
    document['accessors'] = accessors
    document['bufferViews'] = views
    document['buffers'] = [{'byteLength': len(out)}]
    encoded = json.dumps(document, separators=(',', ':')).encode('utf-8')
    while len(encoded) % 4:
        encoded += b' '
    total = 12 + 8 + len(encoded) + 8 + len(out)
    glb = (struct.pack('<4sII', b'glTF', 2, total) +
           struct.pack('<I4s', len(encoded), b'JSON') + encoded +
           struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
    return glb, old_count, welded_count, len(accessors), len(views)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', help='arena.ai source GLB')
    parser.add_argument('--triangles', type=int, default=80000,
                        help='target triangle count (default: 80000)')
    args = parser.parse_args()
    glb, old, welded, accessors, views = build(args.source, args.triangles)
    ARCHIVE.parent.mkdir(parents=True, exist_ok=True)
    ARCHIVE.write_bytes(gzip.compress(glb, compresslevel=9, mtime=0))
    DESCRIPTOR.write_text(
        '/* Generated by tools/build_player_model.py; welded arena.ai player. */\n'
        f'window.POP_ATTACK_WALK_MODEL={{url:"assets/walking-model.glb.gz",'
        f'decodedBytes:{len(glb)}}};\n', encoding='utf-8')
    print(f'{ARCHIVE}: {ARCHIVE.stat().st_size:,} bytes; GLB: {len(glb):,}; '
          f'vertices {old:,} -> {welded:,}; accessors {accessors}; views {views}')


if __name__ == '__main__':
    main()
