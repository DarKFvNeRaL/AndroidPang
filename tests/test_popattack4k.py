"""Check the separate 4K APK against the exact original model and approved APK.

  MARCOS_HERO_GLB=/path/to/walkingmarcostest.glb \
    python3 tests/test_popattack4k.py popattack4k.apk --pixels

Requires Pillow. --pixels additionally checks that both decoded 4K textures
are exactly Pillow's Lanczos downsample of the original pixels (using the same
Pillow version as the build). This does not test Android installation or APK
signatures; use apksigner and a device for those checks.
"""

import argparse
import base64
import copy
import gzip
import io
import os
from pathlib import Path
import re
import struct
import sys
from zipfile import ZIP_STORED, ZipFile

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_marcos_game_data import MODEL  # noqa: E402
from build_popattack4k import MODEL_SCRIPT, RENDERER, parse_glb, read_original, renderer_for_4k, sha256  # noqa: E402


def model_from_apk(apk):
    script = apk.read(MODEL_SCRIPT)
    length = re.search(rb'var MARCOS_HERO_BYTES = (\d+);', script)
    encoded = re.search(rb'var MARCOS_HERO_GZIP_BASE64 = "([A-Za-z0-9+/=]+)";', script)
    assert length and encoded, 'missing embedded Marco data'
    model = gzip.decompress(base64.b64decode(encoded.group(1), validate=True))
    assert int(length.group(1)) == len(model), 'wrong embedded model length'
    return model


def check_stored_alignment(apk):
    for item in apk.infolist():
        if item.compress_type == ZIP_STORED:
            apk.fp.seek(item.header_offset)
            header = apk.fp.read(30)
            assert header[:4] == b'PK\x03\x04', item.filename
            name_len, extra_len = struct.unpack_from('<HH', header, 26)
            assert (item.header_offset + 30 + name_len + extra_len) % 4 == 0, item.filename


def check_model(original, variant, check_pixels):
    old, old_bin = parse_glb(original)
    new, new_bin = parse_glb(variant)
    assert len(old['images']) == len(new['images']) == 2
    assert len(old['bufferViews']) == len(new['bufferViews'])
    image_views = {image['bufferView'] for image in old['images']}
    assert len(image_views) == 2
    segments = sorted((old['bufferViews'][i].get('byteOffset', 0),
                       old['bufferViews'][i]['byteLength'], i) for i in image_views)

    # Only offsets, PNG view lengths and total buffer length may differ in the
    # glTF JSON. In particular meshes, accessors, nodes, skins, animations,
    # materials, texture settings, transforms and scene metadata must match.
    expected = copy.deepcopy(old)
    expected['buffers'][0]['byteLength'] = len(new_bin)
    for index, view in enumerate(expected['bufferViews']):
        view['byteOffset'] = new['bufferViews'][index].get('byteOffset', 0)
        if index in image_views:
            view['byteLength'] = new['bufferViews'][index]['byteLength']
    assert expected == new, 'non-texture GLB metadata changed'
    assert len(new['skins'][0]['joints']) == 41
    assert len(new['animations'][0]['channels']) == 123
    primitive = new['meshes'][0]['primitives'][0]
    assert new['accessors'][primitive['attributes']['POSITION']]['count'] == 1499130

    # Verify exact offset shifts, all non-image binary segments (including
    # padding and otherwise-unreferenced bytes), and new PNG alignment.
    old_cursor = new_cursor = 0
    changes = []
    for start, length, index in segments:
        view = new['bufferViews'][index]
        new_start, new_length = view['byteOffset'], view['byteLength']
        assert new_start % 4 == 0
        assert old_bin[old_cursor:start] == new_bin[new_cursor:new_start], 'non-texture binary bytes changed'
        assert bytes(old_bin[start:start + 8]) == bytes(new_bin[new_start:new_start + 8]) == b'\x89PNG\r\n\x1a\n'
        assert struct.unpack_from('>II', old_bin, start + 16) == (8192, 8192)
        assert struct.unpack_from('>II', new_bin, new_start + 16) == (4096, 4096)
        padding = -new_length % 4
        assert bytes(new_bin[new_start + new_length:new_start + new_length + padding]) == b'\0' * padding
        changes.append((start + length, new_length + padding - length))
        old_cursor, new_cursor = start + length, new_start + new_length + padding
        if check_pixels:
            with Image.open(io.BytesIO(old_bin[start:start + length])) as original_image:
                with Image.open(io.BytesIO(new_bin[new_start:new_start + new_length])) as actual:
                    expected_image = original_image.resize((4096, 4096), Image.Resampling.LANCZOS)
                    actual.load()
                    assert actual.mode == original_image.mode
                    assert ImageChops.difference(expected_image, actual).getbbox() is None, 'unexpected resampling pixels'
            print(f'PASS: texture bufferView {index}: exact 4096x4096 Lanczos pixels')
        else:
            with Image.open(io.BytesIO(new_bin[new_start:new_start + new_length])) as actual:
                actual.verify()
    assert old_bin[old_cursor:] == new_bin[new_cursor:], 'non-texture binary tail changed'
    for index, view in enumerate(old['bufferViews']):
        offset = view.get('byteOffset', 0)
        shifted = offset + sum(delta for end, delta in changes if offset >= end)
        assert new['bufferViews'][index].get('byteOffset', 0) == shifted, f'wrong offset for bufferView {index}'
        if index not in image_views:
            old_bytes = old_bin[offset:offset + view['byteLength']]
            new_offset = new['bufferViews'][index].get('byteOffset', 0)
            new_bytes = new_bin[new_offset:new_offset + view['byteLength']]
            assert old_bytes == new_bytes, f'bufferView {index} changed'
    print(f'PASS: GLB metadata and {len(old["bufferViews"]) - 2} non-image bufferViews unchanged')
    print(f'4K GLB: {len(variant):,} bytes; SHA-256 {sha256(variant)}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk', nargs='?', type=Path, default=ROOT / 'popattack4k.apk')
    parser.add_argument('--source-apk', type=Path, default=ROOT / 'PopAttack-test.apk')
    parser.add_argument('--model', type=Path, default=Path(os.environ.get('MARCOS_HERO_GLB', MODEL)))
    parser.add_argument('--pixels', action='store_true')
    args = parser.parse_args()
    original = read_original(args.model)
    with ZipFile(args.source_apk) as source, ZipFile(args.apk) as variant:
        source_names, variant_names = source.namelist(), variant.namelist()
        assert source_names == variant_names and len(source_names) == len(set(source_names)), 'APK entries differ'
        for item in source.infolist():
            assert item.compress_type == variant.getinfo(item.filename).compress_type, item.filename
            if item.filename not in (MODEL_SCRIPT, RENDERER):
                assert source.read(item) == variant.read(item.filename), f'APK entry changed: {item.filename}'
        assert model_from_apk(source) == original, 'source APK does not contain the original GLB'
        model = model_from_apk(variant)
        assert variant.read(RENDERER) == renderer_for_4k(source.read(RENDERER), len(model)), 'unexpected renderer changes'
        assert 'com.poppanic.arcade'.encode('utf-16le') in variant.read('AndroidManifest.xml')
        check_stored_alignment(variant)
        print('PASS: only the embedded model and 4K renderer differ between APKs; stored entries aligned')
        check_model(original, model, args.pixels)
    print('PASS: game, Android manifest, fallback atlases, geometry, rig, walk, hitbox and aura preserved')


if __name__ == '__main__':
    main()
