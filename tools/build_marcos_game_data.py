"""Prepare the exact LFS walking model for offline browser and APK builds.

The checked-in web page can fetch the original GLB from a repository-root HTTP
server.  Offline builds instead embed a losslessly compressed copy in a script,
so file:// browsers and the Android WebView need neither file XHR nor a network.
Set MARCOS_HERO_GLB to use another local copy of the *same* original file.
"""

import base64
import gzip
import hashlib
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / 'art/uploads/marcos-3d-model-pack/walkingmarcostest.glb'
MODEL_SIZE = 121665676
MODEL_SHA256 = 'fd2fd13043b93052ccfade669f4b1cd983ca5ae75171a5ab2710711dbebd67f9'


def embedded_script():
    path = Path(os.environ.get('MARCOS_HERO_GLB', MODEL))
    try:
        data = path.read_bytes()
    except FileNotFoundError:
        raise SystemExit(f'Marco model not found: {path}. Fetch its Git LFS object first.')
    if data.startswith(b'version https://git-lfs.github.com/spec/v1'):
        raise SystemExit(f'{path} is a Git LFS pointer, not the model. Run git lfs pull first.')
    if len(data) != MODEL_SIZE or hashlib.sha256(data).hexdigest() != MODEL_SHA256:
        raise SystemExit(f'{path} is not the requested original walkingmarcostest.glb')
    # gzip only changes storage; decompressing yields the original GLB byte for
    # byte. mtime=0 avoids baking a timestamp into every build.
    encoded = base64.b64encode(gzip.compress(data, compresslevel=9, mtime=0))
    return (b'/* Original walkingmarcostest.glb, losslessly gzip-compressed. */\n'
            b'var MARCOS_HERO_BYTES = ' + str(len(data)).encode('ascii') + b';\n'
            b'var MARCOS_HERO_GZIP_BASE64 = "' + encoded + b'";\n')


if __name__ == '__main__':
    out = ROOT / 'build/marcos3d-data.js'
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(embedded_script())
    print(f'{out} ({out.stat().st_size} bytes)')
