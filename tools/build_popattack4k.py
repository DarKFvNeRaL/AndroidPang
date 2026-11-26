"""Build a separate unsigned 4K-texture test APK from the approved 8K APK.

Requires Pillow and the exact original LFS GLB. Example:
  MARCOS_HERO_GLB=/path/to/walkingmarcostest.glb python3 tools/build_popattack4k.py
  python3 tools/sign_apkv2.py build/popattack4k-unsigned.apk popattack4k.apk \
      --key /path/to/key.pem --cert /path/to/cert.pem

Only the two embedded PNG textures are downsampled. Every other GLB bufferView,
model property and APK entry remains unchanged. The approved APK, source model,
standalone outputs and browser ZIP are never rewritten by this builder.
"""

import argparse
import base64
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import struct
from zipfile import ZipFile

from PIL import Image

from build_marcos_game_data import MODEL, MODEL_SHA256, MODEL_SIZE, ROOT
from package import add

MODEL_SCRIPT = 'assets/marcos3d-data.js'
RENDERER = 'assets/marcos3d.js'
IMAGE_SIZE = 4096


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_original(path):
    data = path.read_bytes()
    if len(data) != MODEL_SIZE or sha256(data) != MODEL_SHA256:
        raise ValueError('Input must be the exact original walkingmarcostest.glb, not an LFS pointer or a modified model')
    return data


def parse_glb(data):
    if len(data) < 28:
        raise ValueError('GLB is too short')
    magic, version, total = struct.unpack_from('<III', data)
    if (magic, version, total) != (0x46546c67, 2, len(data)):
        raise ValueError('Not a complete GLB version 2')
    json_length, json_type = struct.unpack_from('<II', data, 12)
    if json_type != 0x4e4f534a or json_length % 4:
        raise ValueError('Invalid GLB JSON chunk')
    binary_header = 20 + json_length
    if binary_header + 8 > len(data):
        raise ValueError('Missing GLB binary chunk')
    binary_length, binary_type = struct.unpack_from('<II', data, binary_header)
    binary_start = binary_header + 8
    if binary_type != 0x004e4942 or binary_start + binary_length != len(data):
        raise ValueError('Unexpected GLB binary chunk or trailing data')
    document = json.loads(data[20:binary_header])
    if len(document.get('buffers', [])) != 1 or document['buffers'][0]['byteLength'] != binary_length:
        raise ValueError('Expected one embedded, unpadded GLB buffer')
    return document, memoryview(data)[binary_start:]


def resized_png(original):
    with Image.open(io.BytesIO(original)) as image:
        if image.format != 'PNG' or image.size != (8192, 8192):
            raise ValueError('Expected an original 8192x8192 PNG texture')
        # Pillow handles transparent images with alpha; do not flatten or
        # introduce a key colour. These two original images happen to be RGB.
        reduced = image.resize((IMAGE_SIZE, IMAGE_SIZE), Image.Resampling.LANCZOS)
        output = io.BytesIO()
        reduced.save(output, format='PNG', optimize=True)
        return output.getvalue()


def downsample_model(original):
    document, old_binary = parse_glb(original)
    images = document.get('images', [])
    views = document.get('bufferViews', [])
    if len(images) != 2 or any(image.get('mimeType') != 'image/png' for image in images):
        raise ValueError('Expected exactly two embedded PNG textures')
    image_views = [image['bufferView'] for image in images]
    if len(set(image_views)) != 2:
        raise ValueError('The two textures must have separate bufferViews')
    segments = []
    for index in image_views:
        view = views[index]
        if view.get('buffer') != 0:
            raise ValueError('Texture is not in the embedded buffer')
        start, length = view.get('byteOffset', 0), view['byteLength']
        if start % 4 or length % 4 or start + length > len(old_binary):
            raise ValueError('Unexpected original texture alignment or bounds')
        segments.append((start, start + length, index))
    segments.sort()
    if segments[0][1] > segments[1][0]:
        raise ValueError('Overlapping texture buffers')

    # Ensure no mesh, skin, animation or other bufferView overlaps a texture.
    for index, view in enumerate(views):
        if index in image_views:
            continue
        start = view.get('byteOffset', 0)
        end = start + view['byteLength']
        if view.get('buffer') != 0 or end > len(old_binary) or any(start < b and end > a for a, b, _ in segments):
            raise ValueError(f'Unexpected overlap or buffer for view {index}')

    new_binary = bytearray()
    cursor = 0
    changes = []
    for start, end, index in segments:
        new_binary.extend(old_binary[cursor:start])
        new_start = len(new_binary)
        png = resized_png(old_binary[start:end])
        new_binary.extend(png)
        new_binary.extend(b'\0' * (-len(new_binary) % 4))
        views[index]['byteOffset'] = new_start
        views[index]['byteLength'] = len(png)
        changes.append((end, len(new_binary) - new_start - (end - start)))
        cursor = end
        print(f'Texture {index}: 8192x8192 ({end-start:,} B) -> 4096x4096 ({len(png):,} B)')
    new_binary.extend(old_binary[cursor:])
    for index, view in enumerate(views):
        if index not in image_views:
            old_offset = view.get('byteOffset', 0)
            view['byteOffset'] = old_offset + sum(delta for end, delta in changes if old_offset >= end)
    document['buffers'][0]['byteLength'] = len(new_binary)

    json_data = json.dumps(document, ensure_ascii=False, allow_nan=False, separators=(',', ':')).encode('utf-8')
    json_data += b' ' * (-len(json_data) % 4)
    if len(new_binary) % 4:
        raise ValueError('GLB binary chunk is not four-byte aligned')
    total = 12 + 8 + len(json_data) + 8 + len(new_binary)
    return (struct.pack('<III', 0x46546c67, 2, total)
            + struct.pack('<II', len(json_data), 0x4e4f534a) + json_data
            + struct.pack('<II', len(new_binary), 0x004e4942) + new_binary)


def embedded_model_script(model):
    encoded = base64.b64encode(gzip.compress(model, compresslevel=9, mtime=0))
    return (b'/* Walking Marco with two 4096px textures, losslessly gzip-compressed. */\n'
            b'var MARCOS_HERO_BYTES = ' + str(len(model)).encode('ascii') + b';\n'
            b'var MARCOS_HERO_GZIP_BASE64 = "' + encoded + b'";\n')


def renderer_for_4k(renderer, model_size):
    replacements = [
        (b'MODEL_BYTES = 121665676', b'MODEL_BYTES = ' + str(model_size).encode('ascii')),
        (b'renderer.capabilities.maxTextureSize < 8192', b'renderer.capabilities.maxTextureSize < 4096'),
        (b'GPU cannot use the original 8192px textures', b'GPU cannot use the 4096px test textures'),
        (b'expected the original walkingmarcostest.glb (fetch its Git LFS object)', b'expected the 4K-texture Marco test model'),
        (b'The only live Marco model is the supplied walkingmarcostest.glb.',
         b'The live Marco model is the walkingmarcostest.glb with 4K textures.'),
        (b'builds embed that exact GLB with lossless gzip; the source checkout can load\n * it from the LFS path.',
         b'builds embed this 4K test GLB with lossless gzip; the source checkout\n * retains the original 8K model.'),
        (b'full model and 8K textures. Switching back to normal calls ensure().',
         b'full model and 4K textures. Switching back to normal calls ensure().'),
    ]
    for old, new in replacements:
        if renderer.count(old) != 1:
            raise ValueError(f'Unexpected renderer; cannot safely replace {old!r}')
        renderer = renderer.replace(old, new)
    return renderer


def verify_source_model(apk, original):
    script = apk.read(MODEL_SCRIPT)
    match = re.search(rb'var MARCOS_HERO_GZIP_BASE64 = "([A-Za-z0-9+/=]+)";', script)
    if not match:
        raise ValueError('Source APK does not embed the original model')
    embedded = gzip.decompress(base64.b64decode(match.group(1), validate=True))
    if embedded != original:
        raise ValueError('Source APK model does not match the verified original')


def build(source_apk, original, model, output):
    with ZipFile(source_apk) as source:
        names = source.namelist()
        if len(names) != len(set(names)) or any(name.startswith('META-INF/') for name in names):
            raise ValueError('Expected a v2-only source APK without duplicate or META-INF entries')
        if MODEL_SCRIPT not in names or RENDERER not in names:
            raise ValueError('Source APK is missing the Marco renderer or model')
        verify_source_model(source, original)
        renderer = renderer_for_4k(source.read(RENDERER), len(model))
        script = embedded_model_script(model)
        output.parent.mkdir(parents=True, exist_ok=True)
        # Rebuild the ZIP without the original APK signing block. Android's
        # stored resource/media entries retain four-byte alignment via add().
        with ZipFile(output, 'w') as destination:
            for item in source.infolist():
                data = script if item.filename == MODEL_SCRIPT else renderer if item.filename == RENDERER else source.read(item)
                add(destination, item.filename, data, item.compress_type)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-apk', type=Path, default=ROOT / 'PopAttack-test.apk')
    parser.add_argument('--model', type=Path, default=Path(os.environ.get('MARCOS_HERO_GLB', MODEL)))
    args = parser.parse_args()
    # Fixed, ignored outputs prevent accidental overwrites of the approved APK,
    # original LFS model, browser ZIP, or editable game sources.
    unsigned = ROOT / 'build/popattack4k-unsigned.apk'
    model_output = ROOT / 'build/popattack4k.glb'
    if {args.source_apk.resolve(), args.model.resolve()} & {unsigned.resolve(), model_output.resolve()}:
        parser.error('Source APK and model cannot be either of the generated outputs')
    original = read_original(args.model)
    model = downsample_model(original)
    model_output.parent.mkdir(parents=True, exist_ok=True)
    model_output.write_bytes(model)
    print(f'4K GLB: {len(model):,} B, SHA-256 {sha256(model)}')
    build(args.source_apk, original, model, unsigned)
    print(f'Unsigned APK: {unsigned} ({unsigned.stat().st_size:,} B)')


if __name__ == '__main__':
    main()
