"""Re-encode the hero GLB with a phone-sized texture.

marcos3dwithgun.glb ships an 8192x8192 base colour atlas. That is 256 MB once
uploaded as RGBA, which blows past the texture memory of most Android GPUs --
the upload fails and the model renders black or not at all. The hero is drawn
at 56 px, so 2048 is already far more detail than can be seen.

Everything except the image is kept byte-identical: every bufferView is copied
in order and only the pixel data is replaced.
"""

import io
import json
import struct
import sys

import numpy as np
from PIL import Image

TEX = 2048
QUALITY = 88


def read_glb(path):
    data = open(path, 'rb').read()
    magic, ver, _ = struct.unpack('<III', data[:12])
    assert magic == 0x46546C67, 'not a GLB'
    off = 12
    js = bin_chunk = None
    while off < len(data):
        ln, kind = struct.unpack('<II', data[off:off + 8])
        body = data[off + 8:off + 8 + ln]
        if kind == 0x4E4F534A:
            js = json.loads(body.decode('utf-8'))
        elif kind == 0x004E4942:
            bin_chunk = body
        off += 8 + ln
    return js, bin_chunk


def write_glb(path, js, bin_chunk):
    jb = json.dumps(js, separators=(',', ':')).encode('utf-8')
    jb += b' ' * ((4 - len(jb) % 4) % 4)
    bb = bin_chunk + b'\x00' * ((4 - len(bin_chunk) % 4) % 4)
    total = 12 + 8 + len(jb) + 8 + len(bb)
    out = bytearray()
    out += struct.pack('<III', 0x46546C67, 2, total)
    out += struct.pack('<II', len(jb), 0x4E4F534A) + jb
    out += struct.pack('<II', len(bb), 0x004E4942) + bb
    open(path, 'wb').write(out)
    return total


def main(src, dst):
    js, bn = read_glb(src)
    img_i = 0
    img = js['images'][img_i]
    old_bv = img['bufferView']

    bv = js['bufferViews'][old_bv]
    o = bv.get('byteOffset', 0)
    raw = bn[o:o + bv['byteLength']]
    pic = Image.open(io.BytesIO(raw)).convert('RGB')
    print(f'source texture {pic.width}x{pic.height} ({len(raw)} bytes)')

    pic = pic.resize((TEX, TEX), Image.LANCZOS)
    buf = io.BytesIO()
    pic.save(buf, 'JPEG', quality=QUALITY, optimize=True)
    new_raw = buf.getvalue()
    img['mimeType'] = 'image/jpeg'
    print(f'new texture {TEX}x{TEX} ({len(new_raw)} bytes)')

    # Re-emit every bufferView in order, substituting the new pixel data.
    out = bytearray()
    fresh = []
    for i, b in enumerate(js['bufferViews']):
        if i == old_bv:
            payload = new_raw
            stride = None
        else:
            s = b.get('byteOffset', 0)
            payload = bn[s:s + b['byteLength']]
            stride = b.get('byteStride')
        while len(out) % 4:
            out.append(0)
        entry = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(payload)}
        if stride:
            entry['byteStride'] = stride
        if 'target' in b:
            entry['target'] = b['target']
        out += payload
        fresh.append(entry)
    js['bufferViews'] = fresh
    while len(out) % 4:
        out.append(0)
    js['buffers'] = [{'byteLength': len(out)}]

    total = write_glb(dst, js, bytes(out))
    print(f'wrote {dst} ({total} bytes, was {len(open(src, "rb").read())})')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
