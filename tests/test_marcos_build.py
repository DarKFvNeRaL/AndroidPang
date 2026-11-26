"""Check that a packaged APK contains only the requested Marco model.

Usage: python3 tests/test_marcos_build.py [path/to/signed-or-unsigned.apk]
This is an asset check, not an Android device or signature test.
"""

import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
APK = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'PopAttack-test.apk'
MODEL_HASH = 'fd2fd13043b93052ccfade669f4b1cd983ca5ae75171a5ab2710711dbebd67f9'
FALLBACK_HASH = 'c65a2152b1a444977d715b1b1f4340ec0a8a8eeaaf84664a61443d9cd9ead7bd'


def sha(data):
    return hashlib.sha256(data).hexdigest()


with ZipFile(APK) as apk:
    names = set(apk.namelist())
    script = apk.read('assets/marcos3d-data.js')
    match = re.search(rb'var MARCOS_HERO_GZIP_BASE64 = "([A-Za-z0-9+/=]+)";', script)
    assert match, 'the embedded original model is missing'
    model = gzip.decompress(base64.b64decode(match.group(1), validate=True))
    assert len(model) == 121665676 and sha(model) == MODEL_HASH, 'the GLB was changed or replaced'

    magic, version, length = struct.unpack_from('<III', model)
    assert (magic, version, length) == (0x46546c67, 2, len(model))
    json_length, json_type = struct.unpack_from('<II', model, 12)
    assert json_type == 0x4e4f534a
    gltf = json.loads(model[20:20 + json_length])
    assert len(gltf['meshes']) == len(gltf['skins']) == len(gltf['animations']) == 1
    assert len(gltf['skins'][0]['joints']) == 41
    assert len(gltf['animations'][0]['channels']) == 123
    primitive = gltf['meshes'][0]['primitives'][0]
    assert gltf['accessors'][primitive['attributes']['POSITION']]['count'] == 1499130
    binary_offset = 20 + json_length + 8
    for image in gltf['images']:
        view = gltf['bufferViews'][image['bufferView']]
        offset = binary_offset + view.get('byteOffset', 0)
        assert model[offset:offset + 8] == b'\x89PNG\r\n\x1a\n'
        assert struct.unpack_from('>II', model, offset + 16) == (8192, 8192)
    assert len(gltf['images']) == 2

    atlas = apk.read('assets/assets/hero-3d.webp')
    assert sha(atlas) == FALLBACK_HASH, 'the same-model fallback was replaced'
    assert atlas[:4] == b'RIFF' and atlas[8:16] == b'WEBPVP8L' and atlas[20] == 0x2f
    bits = struct.unpack_from('<I', atlas, 21)[0]
    assert ((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1) == (3840, 3840)

    for old in ('hero_upper.glb', 'hero-stand.webp', 'hero-run.webp', 'hero-idle.webp', 'hero-shoot.webp'):
        assert not any(name.endswith('/' + old) for name in names), f'old Marco asset shipped: {old}'
    html = apk.read('assets/index.html')
    assert b'id="hero-3d"' in html
    assert not any(('id="' + old + '"').encode() in html for old in ('hero-stand', 'hero-run', 'hero-idle'))
    for name in ('marcos3d.js', 'sculpt-play.js', 'fflate.min.js', 'kika-dog.js',
                 'game.js', 'hero-events.js', 'bricks.js', 'boosts.js', 'assets/kika-motions.webp'):
        assert apk.read('assets/' + name) == (ROOT / 'web' / name).read_bytes(), f'wrong packaged {name}'
    assert b'const temporaryRule1=true' in apk.read('assets/bricks.js')
    assert b'const heroSize=61.6' in apk.read('assets/sculpt-play.js')
    assert b'const heroHeight=57.2, heroHitHalfWidth=11.88' in apk.read('assets/game.js')
    assert 'assets/assets/fflate-license.txt' in names

print('PASS: exact original GLB, 8K textures/rig/animation, lossless same-model fallback, and no old Marco assets')
