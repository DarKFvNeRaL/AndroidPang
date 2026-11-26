#!/usr/bin/env python3
"""Inspect the supplied Marco GLB without changing it or the game.

This is a rigging diagnostic, not a shooting-animation builder. It evaluates the
original walk at the game's 0.11-second idle frame, reports bone origins in the
mesh's coordinate system, and checks position-welded surface connectivity.

Requires NumPy and SciPy. Example:
    OPENBLAS_NUM_THREADS=1 python tools/audit_marcos_rig.py \
        /path/to/walkingmarcostest.glb --work-dir build/marco-rig-audit

The optional work directory receives a JSON report, posed vertex positions and
weld maps; it should normally be under ignored build/. Only the SHA-256-verified
original GLB is accepted. A Git LFS pointer is not a valid input.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation

MODEL_SHA256 = 'fd2fd13043b93052ccfade669f4b1cd983ca5ae75171a5ab2710711dbebd67f9'
IDLE_TIME = .11
WELD_SCALE = 100_000  # Round bind-space positions to 1e-5 model units.

_COMPONENTS = {
    5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2',
    5125: '<u4', 5126: '<f4',
}
_WIDTHS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


class OriginalGLB:
    """Read the known, self-contained GLB's JSON and non-sparse accessors."""

    def __init__(self, path: Path):
        self.path = path
        self.sha256 = file_sha256(path)
        if self.sha256 != MODEL_SHA256:
            raise ValueError('expected the SHA-256-verified original GLB, not an LFS pointer or another model')
        with path.open('rb') as source:
            header = source.read(20)
            if len(header) != 20:
                raise ValueError('truncated GLB header')
            magic, version, length, json_length, json_type = struct.unpack('<4sIIII', header)
            if (magic, version, length, json_type) != (b'glTF', 2, path.stat().st_size, 0x4E4F534A):
                raise ValueError('invalid GLB header or JSON chunk')
            self.json = json.loads(source.read(json_length))
            binary_header = source.read(8)
            if len(binary_header) != 8:
                raise ValueError('truncated GLB binary header')
            binary_length, binary_type = struct.unpack('<II', binary_header)
            if binary_type != 0x004E4942 or 28 + json_length + binary_length > length:
                raise ValueError('invalid GLB binary chunk')
            self.binary_offset = 28 + json_length
        self.data = np.memmap(path, mode='r', dtype='u1')

    def accessor(self, index: int) -> np.ndarray:
        accessor = self.json['accessors'][index]
        if 'sparse' in accessor or 'bufferView' not in accessor:
            raise ValueError('sparse or missing buffer views are not supported by this diagnostic')
        view = self.json['bufferViews'][accessor['bufferView']]
        if view.get('buffer', 0) != 0:
            raise ValueError('external buffers are not supported')
        dtype = np.dtype(_COMPONENTS[accessor['componentType']])
        width = _WIDTHS[accessor['type']]
        stride = view.get('byteStride', dtype.itemsize * width)
        offset = self.binary_offset + view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        return np.ndarray((accessor['count'], width), dtype=dtype, buffer=self.data,
                          offset=offset, strides=(stride, dtype.itemsize))


def slerp(a: np.ndarray, b: np.ndarray, fraction: float) -> np.ndarray:
    """Interpolate glTF quaternions (x, y, z, w), using the shortest arc."""
    dot = float(np.dot(a, b))
    if dot < 0:
        b, dot = -b, -dot
    if dot > .9995:
        value = a + fraction * (b - a)
        return value / np.linalg.norm(value)
    angle = np.arccos(np.clip(dot, -1., 1.))
    return (a * np.sin((1 - fraction) * angle) + b * np.sin(fraction * angle)) / np.sin(angle)


def interpolate(times: np.ndarray, values: np.ndarray, time: float,
                path: str, interpolation: str) -> np.ndarray:
    """Evaluate STEP or LINEAR animation channels at a fixed clip time."""
    if interpolation not in ('LINEAR', 'STEP'):
        raise ValueError(f'unsupported interpolation: {interpolation}')
    i = int(np.clip(np.searchsorted(times, time, side='right') - 1, 0, len(times) - 1))
    if i == len(times) - 1 or interpolation == 'STEP' or time <= times[0]:
        return values[i]
    fraction = float((time - times[i]) / (times[i + 1] - times[i]))
    if path == 'rotation':
        return slerp(values[i], values[i + 1], fraction)
    return values[i] * (1 - fraction) + values[i + 1] * fraction


def world_transforms(model: OriginalGLB, time: float) -> list[np.ndarray]:
    gltf = model.json
    nodes = gltf['nodes']
    if any('matrix' in node for node in nodes):
        raise ValueError('this diagnostic expects TRS nodes')
    translations = np.array([n.get('translation', [0, 0, 0]) for n in nodes], dtype='f8')
    rotations = np.array([n.get('rotation', [0, 0, 0, 1]) for n in nodes], dtype='f8')
    scales = np.array([n.get('scale', [1, 1, 1]) for n in nodes], dtype='f8')
    animation = gltf['animations'][0]
    targets = {'translation': translations, 'rotation': rotations, 'scale': scales}
    for channel in animation['channels']:
        target = channel['target']
        if target['path'] not in targets:
            raise ValueError(f"unsupported animation channel: {target['path']}")
        sampler = animation['samplers'][channel['sampler']]
        times = model.accessor(sampler['input']).ravel()
        values = model.accessor(sampler['output']).astype('f8')
        targets[target['path']][target['node']] = interpolate(
            times, values, time, target['path'], sampler.get('interpolation', 'LINEAR'))

    matrices = np.tile(np.eye(4), (len(nodes), 1, 1))
    matrices[:, :3, :3] = Rotation.from_quat(rotations).as_matrix() * scales[:, None, :]
    matrices[:, :3, 3] = translations
    parents = np.full(len(nodes), -1, dtype=int)
    for parent, node in enumerate(nodes):
        for child in node.get('children', []):
            if parents[child] != -1:
                raise ValueError('node has more than one parent')
            parents[child] = parent
    world: list[np.ndarray | None] = [None] * len(nodes)

    def visit(index: int) -> np.ndarray:
        if world[index] is None:
            parent = parents[index]
            world[index] = matrices[index] if parent < 0 else visit(parent) @ matrices[index]
        return world[index]  # type: ignore[return-value]

    return [visit(i) for i in range(len(nodes))]


def skin_positions(positions: np.ndarray, joints: np.ndarray, weights: np.ndarray,
                   matrices: np.ndarray) -> np.ndarray:
    """Apply the original four-influence linear skin in mesh coordinates."""
    result = np.zeros_like(positions, dtype='f4')
    for slot in range(joints.shape[1]):
        for bone, matrix in enumerate(matrices):
            selected = np.flatnonzero((joints[:, slot] == bone) & (weights[:, slot] != 0))
            if not len(selected):
                continue
            transformed = positions[selected] @ matrix[:3, :3].T + matrix[:3, 3]
            result[selected] += transformed * weights[selected, slot, None]
    return result


def surface_stats(bind_positions: np.ndarray, posed_positions: np.ndarray,
                  indices: np.ndarray) -> tuple[dict, np.ndarray, np.ndarray]:
    # This diagnostic welds by bind position, not by UV, normals or weights.
    # It describes geometric connectivity; it does NOT say the pieces were
    # authored as separate objects, or propose where a safe seam should be cut.
    rounded = np.rint(bind_positions * WELD_SCALE).astype('i4')
    _, first, inverse = np.unique(rounded, axis=0, return_index=True, return_inverse=True)
    faces = inverse[indices.reshape(-1, 3)]
    edges = np.concatenate((faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]))
    edges.sort(axis=1)
    edges, incidence = np.unique(edges, axis=0, return_counts=True)
    a, b = edges.T
    graph = coo_matrix((np.ones(2 * len(a), dtype='u1'),
                        (np.r_[a, b], np.r_[b, a])), shape=(len(first), len(first))).tocsr()
    components, labels = connected_components(graph, directed=False)
    component_sizes = np.bincount(labels)
    points = posed_positions[first]
    area2 = np.linalg.norm(np.cross(points[faces[:, 1]] - points[faces[:, 0]],
                                    points[faces[:, 2]] - points[faces[:, 0]]), axis=1)
    residual = np.max(np.abs(posed_positions - posed_positions[first[inverse]]))
    counts, totals = np.unique(incidence, return_counts=True)
    return ({
        'weld_rounding_units': 1 / WELD_SCALE,
        'welded_positions': len(first),
        'triangles': len(faces),
        'unique_edges': len(edges),
        'edge_face_incidence_counts': {str(int(k)): int(v) for k, v in zip(counts, totals)},
        'connected_components': int(components),
        'largest_component_vertices': int(component_sizes.max()),
        'idle_twice_area_at_most_1e-10': int(np.count_nonzero(area2 <= 1e-10)),
        'max_idle_weld_coordinate_residual': float(residual),
    }, first, inverse)


def inspect(path: Path) -> tuple[dict, np.ndarray, np.ndarray, np.ndarray]:
    model = OriginalGLB(path)
    gltf = model.json
    if len(gltf['meshes']) != 1 or len(gltf['skins']) != 1 or len(gltf['animations']) != 1:
        raise ValueError('expected the original model with one mesh, skin and walk clip')
    mesh_nodes = [i for i, node in enumerate(gltf['nodes']) if node.get('mesh') == 0 and node.get('skin') == 0]
    if len(mesh_nodes) != 1:
        raise ValueError('expected one skinned mesh node')
    primitive = gltf['meshes'][0]['primitives'][0]
    attributes = primitive['attributes']
    positions = model.accessor(attributes['POSITION'])
    joints = model.accessor(attributes['JOINTS_0'])
    weights = model.accessor(attributes['WEIGHTS_0'])
    indices = model.accessor(primitive['indices']).ravel()
    world = world_transforms(model, IDLE_TIME)
    skin = gltf['skins'][0]
    mesh_inverse = np.linalg.inv(world[mesh_nodes[0]])
    inverse_bind = model.accessor(skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    matrices = np.array([mesh_inverse @ world[node] @ bind
                         for node, bind in zip(skin['joints'], inverse_bind)])
    posed = skin_positions(positions, joints, weights, matrices)
    surface, first, inverse = surface_stats(positions, posed, indices)

    names = [gltf['nodes'][node]['name'] for node in skin['joints']]
    interesting = ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
                   'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand']
    bone_origins = {}
    for name in interesting:
        bone_node = skin['joints'][names.index(name)]
        bone_origins[name] = (mesh_inverse @ world[bone_node])[:3, 3].tolist()

    # A deliberately simple, reproducible spatial probe. It includes a rear
    # upper-torso/hood region but is not a semantic segmentation of the model.
    x, y, z = posed.T
    rear_sample = (np.abs(x) < .20) & (y > 1.22) & (y < 1.40) & (z < .05)
    influences = {}
    for name in ('LeftHand', 'RightHand'):
        number = names.index(name)
        weight = np.where(joints == number, weights, 0).sum(axis=1)
        influences[name] = {
            'all_vertices_weight_above_0.5': int(np.count_nonzero(weight > .5)),
            'rear_sample_vertices_weight_above_0.5': int(np.count_nonzero(rear_sample & (weight > .5))),
        }

    report = {
        'model_sha256': model.sha256,
        'clip': gltf['animations'][0].get('name', ''),
        'idle_time_seconds': IDLE_TIME,
        'mesh_vertex_records': len(positions),
        'joint_count': len(skin['joints']),
        'posed_mesh_bounds': {'min': posed.min(axis=0).tolist(), 'max': posed.max(axis=0).tolist()},
        'bone_origins_in_mesh_coordinates': bone_origins,
        'rear_upper_torso_box': {
            'bounds': 'abs(x) < 0.20, 1.22 < y < 1.40, z < 0.05',
            'vertex_records': int(np.count_nonzero(rear_sample)),
            'hand_influences': influences,
        },
        'position_welded_surface': surface,
    }
    return report, posed, first, inverse


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('glb', type=Path, help='the exact original walkingmarcostest.glb')
    parser.add_argument('--work-dir', type=Path, help='optional directory for the report and NumPy arrays')
    args = parser.parse_args()
    try:
        report, posed, first, inverse = inspect(args.glb)
    except (OSError, ValueError, KeyError, IndexError) as error:
        print(f'rig audit: {error}', file=sys.stderr)
        return 1
    text = json.dumps(report, indent=2, sort_keys=True) + '\n'
    if args.work_dir:
        args.work_dir.mkdir(parents=True, exist_ok=True)
        (args.work_dir / 'report.json').write_text(text, encoding='utf-8')
        np.save(args.work_dir / 'idle-positions.npy', posed)
        np.savez_compressed(args.work_dir / 'weld-map.npz', first=first, inverse=inverse)
    print(text, end='')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
