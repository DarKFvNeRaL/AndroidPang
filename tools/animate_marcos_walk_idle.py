"""Add breathing and directional walks to the earlier rigged held-rifle Marco.

Input is the checked-in 2K animated export based on the same fused character as
last APK. Its authored walk, skinned mesh, skeleton, normals, and embedded PBR
textures are retained. The new Idle keeps the original planted pose and gently
expands the two spine bones; Walk_Left/Walk_Right turn the same walking clip.
This generates a separate GLB and does not change the game or any APK.
"""
import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import struct

from build_marcos_static_model import unpack_glb
from export_marcos_animated import floats

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / 'Marcos-rigged-idle-walk-2K.glb'
INPUT_SHA = '79a924bd6c85fdfbbe8d0b8b0062f4e0e340e0cf36c0d11f0b3ec1bd6759a9be'
IDLE_SECONDS = 3.0
IDLE_SAMPLES = 49
YAW = 1.40


def animate(raw):
    if hashlib.sha256(raw).hexdigest() != INPUT_SHA:
        raise ValueError('Input is not the verified rigged held-rifle character')
    doc, original_binary = unpack_glb(raw)
    animations = {animation['name']: animation for animation in doc['animations']}
    if set(animations) != {'Walk', 'Idle'} or len(doc['skins'][0]['joints']) != 41:
        raise ValueError('Unexpected character skeleton or clips')
    root_index = doc['scenes'][doc.get('scene', 0)]['nodes'][0]
    root = doc['nodes'][root_index]
    if root.get('name') != 'Armature' or any(k in root for k in ('matrix', 'rotation', 'scale', 'translation')):
        raise ValueError('Unexpected armature root transform')

    output = bytearray(original_binary)

    def accessor(values, components, kind, **extra):
        while len(output) % 4:
            output.append(0)
        data = struct.pack('<' + 'f' * len(values), *values)
        view_index = len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(output), 'byteLength': len(data)})
        output.extend(data)
        index = len(doc['accessors'])
        doc['accessors'].append({'bufferView': view_index, 'componentType': 5126,
                                 'count': len(values) // components, 'type': kind, **extra})
        return index

    def times(values):
        return accessor(values, 1, 'SCALAR', min=[values[0]], max=[values[-1]])

    def root_track(animation, yaw, duration):
        t = times([0.0, duration])
        q = [0.0, math.sin(yaw / 2), 0.0, math.cos(yaw / 2)]
        out = accessor(q + q, 4, 'VEC4')
        i = len(animation['samplers'])
        animation['samplers'].append({'input': t, 'output': out, 'interpolation': 'LINEAR'})
        animation['channels'].append({'sampler': i, 'target': {'node': root_index, 'path': 'rotation'}})

    idle = animations['Idle']
    common_time = times([0.0, IDLE_SECONDS])
    for sampler in idle['samplers']:
        sampler['input'] = common_time
    breath_times = [IDLE_SECONDS * i / (IDLE_SAMPLES - 1) for i in range(IDLE_SAMPLES)]
    breath_time_accessor = times(breath_times)
    changed = set()
    for channel in idle['channels']:
        target = channel['target']
        name = doc['nodes'][target['node']]['name']
        if target['path'] != 'scale' or name not in ('Spine1', 'Spine2'):
            continue
        sampler = idle['samplers'][channel['sampler']]
        base = floats(doc, original_binary, sampler['output'])[0]
        # A smooth 3-second inhale/exhale with zero velocity at the loop seam.
        # Legs remain planted; shoulders and the held rifle follow the chest.
        amplitude = (0.004, 0.006, 0.006) if name == 'Spine1' else (0.008, 0.014, 0.010)
        values = []
        for i in range(IDLE_SAMPLES):
            phase = (1.0 - math.cos(2.0 * math.pi * i / (IDLE_SAMPLES - 1))) / 2.0
            values.extend(base[j] * (1.0 + amplitude[j] * phase) for j in range(3))
        sampler['input'] = breath_time_accessor
        sampler['output'] = accessor(values, 3, 'VEC3')
        sampler['interpolation'] = 'LINEAR'
        changed.add(name)
    if changed != {'Spine1', 'Spine2'}:
        raise ValueError('Expected both breathing spine bones')
    root_track(idle, 0.0, IDLE_SECONDS)

    walk = animations['Walk']
    first_time = walk['samplers'][walk['channels'][0]['sampler']]['input']
    duration = floats(doc, original_binary, first_time)[-1][0]
    left, right = copy.deepcopy(walk), copy.deepcopy(walk)
    left['name'], right['name'] = 'Walk_Left', 'Walk_Right'
    root_track(walk, 0.0, duration)
    root_track(left, -YAW, duration)
    root_track(right, YAW, duration)
    doc['animations'] = [idle, walk, left, right]

    while len(output) % 4:
        output.append(0)
    doc['buffers'][0]['byteLength'] = len(output)
    encoded = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    encoded += b' ' * (-len(encoded) % 4)
    total = 12 + 8 + len(encoded) + 8 + len(output)
    return (struct.pack('<4sII', b'glTF', 2, total) +
            struct.pack('<I4s', len(encoded), b'JSON') + encoded +
            struct.pack('<I4s', len(output), b'BIN\0') + output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'build/Marcos-walk-breathe-2K.glb')
    args = parser.parse_args()
    if args.output.resolve() == INPUT.resolve():
        parser.error('refusing to overwrite the source model')
    data = animate(INPUT.read_bytes())
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(data)
    print(f'{args.output}: {len(data):,} bytes; SHA-256 {hashlib.sha256(data).hexdigest()}')


if __name__ == '__main__':
    main()
