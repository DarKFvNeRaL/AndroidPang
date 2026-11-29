"""Embed the checked-in animated Marcos GLB in offline APK/standalone builds.

A source preview can fetch the gzip file over HTTP. Android's file:// WebView
and a single-file browser export cannot rely on local fetch, so those outputs
replace only the small source descriptor with this lossless base64 gzip script.
"""
import base64
import gzip
import re
import struct
from pathlib import Path

MODEL_SCRIPT = 'marcos-model-data.js'
MODEL_ARCHIVE = 'assets/marcos-animated.glb.gz'


def embedded_payload(web: Path) -> tuple[int, bytes]:
    compressed = (web / MODEL_ARCHIVE).read_bytes()
    decoded = gzip.decompress(compressed)
    if len(decoded) < 28 or struct.unpack_from('<4sII', decoded) != (b'glTF', 2, len(decoded)):
        raise ValueError('Animated-model archive is not a complete glTF 2 GLB')
    source = (web / MODEL_SCRIPT).read_text(encoding='utf-8')
    match = re.search(r'decodedBytes:(\d+)', source)
    if not match or int(match[1]) != len(decoded):
        raise ValueError('Animated-model descriptor does not match its archive')
    return len(decoded), base64.b64encode(compressed)


def embedded_script(web: Path) -> bytes:
    length, encoded = embedded_payload(web)
    return (b'/* Losslessly embedded runtime GLB for offline file:// builds. */\n'
            b'window.POP_ATTACK_MARCOS_MODEL={decodedBytes:' + str(length).encode('ascii') +
            b',gzipBase64:"' + encoded + b'"};\n')
