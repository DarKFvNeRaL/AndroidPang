"""Export the earlier rigged, walking held-rifle Marco as a self-contained GLB.

The final static APK contains no skeleton or animation. This export recovers the
previously used animated version from the preserved 8K APK, retains its mesh,
skin and original walk, and substitutes the exact 2K textures from the final
APK. The separate Idle clip holds the walk at t=0.11s, exactly as the old game
renderer did when standing; it is not a newly authored breathing animation.

No APK or source model is modified. The default output is under build/.
"""
import argparse
import base64
import bisect
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import struct
from zipfile import ZipFile

from build_marcos_static_model import unpack_glb

ROOT = Path(__file__).resolve().parents[1]
OLD_APK = ROOT / 'PopAttack-test.apk'
RUNTIME_GZ = ROOT / 'web/assets/marcos-static.glb.gz'
OLD_GLB_SHA = 'fd2fd13043b93052ccfade669f4b1cd983ca5ae75171a5ab2710711dbebd67f9'
STATIC_GLB_SHA = 'deb2401d610a95471813b201362848d998e62a75840c41a31e942c25352c8ecb'
OLD_IMAGE_SHA = (
    '15936629500bec32e97c0027f8ddb8e3b9a5c50cc9b6b6d4c39c2debff3f9be8',
    'c35fefc3f2116c94c8af55308692e9f371719074647b93d66a4629d3b34d65f5',
)
IDLE_TIME = 0.11


def digest(data):
    return hashlib.sha256(data).hexdigest()


def view_bytes(doc, binary, index):
    view = doc['bufferViews'][index]
    start = view.get('byteOffset', 0)
    result = binary[start:start + view['byteLength']]
    if len(result) != view['byteLength']:
        raise ValueError('Buffer view exceeds GLB binary chunk')
    return result.tobytes()


def original_animated_glb():
    with ZipFile(OLD_APK) as apk:
        script = apk.read('assets/marcos3d-data.js')
    match = re.search(rb'MARCOS_HERO_GZIP_BASE64\s*=\s*"([A-Za-z0-9+/=]+)"', script)
    if not match:
        raise ValueError('Preserved APK does not contain the expected animated GLB')
    data = gzip.decompress(base64.b64decode(match[1], validate=True))
    if len(data) != 121665676 or digest(data) != OLD_GLB_SHA:
        raise ValueError('Preserved APK does not contain the verified historical animation')
    return data


def floats(doc, binary, accessor_index):
    accessor = doc['accessors'][accessor_index]
    count = accessor['count']
    components = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[accessor['type']]
    view = doc['bufferViews'][accessor['bufferView']]
    if accessor['componentType'] != 5126 or 'sparse' in accessor:
        raise ValueError('Unexpected animation accessor type')
    stride = view.get('byteStride', 4 * components)
    offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return [struct.unpack_from('<' + 'f' * components, binary, offset + i * stride)
            for i in range(count)]


def slerp(a, b, t):
    # glTF LINEAR quaternion interpolation is shortest-path spherical lerp.
    dot = sum(x * y for x, y in zip(a, b))
    if dot < 0:
        b = tuple(-x for x in b)
        dot = -dot
    if dot > 0.9995:
        result = tuple(x + (y - x) * t for x, y in zip(a, b))
    else:
        theta = math.acos(max(-1.0, min(1.0, dot)))
        scale = math.sin(theta)
        p, q = math.sin((1 - t) * theta) / scale, math.sin(t * theta) / scale
        result = tuple(p * x + q * y for x, y in zip(a, b))
    length = math.sqrt(sum(x * x for x in result))
    return tuple(x / length for x in result)


def sample(doc, binary, sampler, path, seconds):
    times = [t[0] for t in floats(doc, binary, sampler['input'])]
    values = floats(doc, binary, sampler['output'])
    if len(times) != len(values):
        raise ValueError('Unexpected animation output count')
    i = max(0, min(len(times) - 1, bisect.bisect_right(times, seconds) - 1))
    interpolation = sampler.get('interpolation', 'LINEAR')
    if i == len(times) - 1 or interpolation == 'STEP':
        return values[i]
    if interpolation != 'LINEAR':
        raise ValueError('Unexpected animation interpolation')
    t = max(0.0, min(1.0, (seconds - times[i]) / (times[i + 1] - times[i])))
    if path == 'rotation':
        return slerp(values[i], values[i + 1], t)
    return tuple(x + (y - x) * t for x, y in zip(values[i], values[i + 1]))


def export():
    original, source = unpack_glb(original_animated_glb())
    runtime_bytes = gzip.decompress(RUNTIME_GZ.read_bytes())
    if digest(runtime_bytes) != STATIC_GLB_SHA:
        raise ValueError('2K runtime model differs from the final APK model')
    runtime, runtime_binary = unpack_glb(runtime_bytes)
    if len(original.get('skins', [])) != 1 or len(original.get('animations', [])) != 1:
        raise ValueError('Expected the historical one-skin, one-walk GLB')
    if len(original.get('images', [])) != 2 or len(runtime.get('images', [])) != 2:
        raise ValueError('Expected the two shared model textures')
    substitutions = {}
    for index, (old_img, new_img) in enumerate(zip(original['images'], runtime['images'])):
        if old_img['mimeType'] != 'image/png' or new_img['mimeType'] != 'image/png':
            raise ValueError('Expected embedded PNG textures')
        old = view_bytes(original, source, old_img['bufferView'])
        if digest(old) != OLD_IMAGE_SHA[index] or struct.unpack_from('>II', old, 16) != (8192, 8192):
            raise ValueError('Animated texture does not match the original static model')
        new = view_bytes(runtime, runtime_binary, new_img['bufferView'])
        if struct.unpack_from('>II', new, 16) != (2048, 2048):
            raise ValueError('Runtime texture is not 2K')
        substitutions[old_img['bufferView']] = new

    walk = original['animations'][0]
    idle_values = []
    for channel in walk['channels']:
        target = channel['target']
        idle_values.append((target, sample(original, source, walk['samplers'][channel['sampler']],
                                           target['path'], IDLE_TIME)))
    walk['name'] = 'Walk'

    output = bytearray()
    for index, view in enumerate(original['bufferViews']):
        part = substitutions.get(index)
        if part is None:
            part = view_bytes(original, source, index)
        while len(output) % 4:
            output.append(0)
        view['byteOffset'], view['byteLength'] = len(output), len(part)
        output.extend(part)

    def add_accessor(data, count, kind, **extra):
        while len(output) % 4:
            output.append(0)
        view_index = len(original['bufferViews'])
        original['bufferViews'].append({'buffer': 0, 'byteOffset': len(output), 'byteLength': len(data)})
        output.extend(data)
        accessor_index = len(original['accessors'])
        original['accessors'].append({'bufferView': view_index, 'componentType': 5126,
                                      'count': count, 'type': kind, **extra})
        return accessor_index

    # A one-second constant track is a distinct, editor-friendly Idle clip;
    # each sampled bone property holds the exact pose the old renderer used.
    time_accessor = add_accessor(struct.pack('<ff', 0.0, 1.0), 2, 'SCALAR', min=[0.0], max=[1.0])
    idle = {'name': 'Idle', 'samplers': [], 'channels': []}
    for target, value in idle_values:
        kind = 'VEC4' if target['path'] == 'rotation' else 'VEC3'
        value_accessor = add_accessor(struct.pack('<' + 'f' * (2 * len(value)), *(value + value)), 2, kind)
        sampler_index = len(idle['samplers'])
        idle['samplers'].append({'input': time_accessor, 'output': value_accessor, 'interpolation': 'LINEAR'})
        idle['channels'].append({'sampler': sampler_index, 'target': dict(target)})
    original['animations'].append(idle)
    while len(output) % 4:
        output.append(0)
    original['buffers'][0]['byteLength'] = len(output)
    encoded = json.dumps(original, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    encoded += b' ' * (-len(encoded) % 4)
    total = 12 + 8 + len(encoded) + 8 + len(output)
    return (struct.pack('<4sII', b'glTF', 2, total) +
            struct.pack('<I4s', len(encoded), b'JSON') + encoded +
            struct.pack('<I4s', len(output), b'BIN\0') + output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'build/Marcos-rigged-idle-walk-2K.glb')
    args = parser.parse_args()
    if args.output.resolve() in {OLD_APK.resolve(), (ROOT / 'PopAttack-marcos-static.apk').resolve()}:
        parser.error('refusing to overwrite a protected APK')
    result = export()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(result)
    print(f'{args.output}: {len(result):,} bytes; SHA-256 {digest(result)}')


if __name__ == '__main__':
    main()
