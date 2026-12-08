"""Package the official Basis Universal web transcoder for the game (tweak4).

The APK runs from file://, where a separate .wasm cannot be fetched, so the
wasm is embedded as base64 next to the unmodified Emscripten glue:

    python3 tools/build_basis_transcoder.py <basis_universal>/webgl/transcoder/build

writes web/assets/basis-transcoder.js (BASIS factory + BASIS_TRANSCODER_WASM)
and copies the Apache-2.0 licence to web/assets/basis-universal-license.txt.
"""
import base64
import hashlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
build = Path(sys.argv[1]).resolve()
glue = (build / 'basis_transcoder.js').read_text(encoding='utf-8')
wasm = (build / 'basis_transcoder.wasm').read_bytes()
licence = build.parents[2] / 'LICENSE'
out = ROOT / 'web/assets/basis-transcoder.js'
out.write_text('// Basis Universal transcoder (Apache-2.0, Binomial LLC), unmodified build;\n'
               f'// wasm sha256 {hashlib.sha256(wasm).hexdigest()}\n' + glue.rstrip() + '\n'
               'window.BASIS=BASIS;\nwindow.BASIS_TRANSCODER_WASM="' + base64.b64encode(wasm).decode('ascii') + '";\n',
               encoding='utf-8')
(ROOT / 'web/assets/basis-universal-license.txt').write_text(
    'Basis Universal (https://github.com/BinomialLLC/basis_universal)\n\n' + licence.read_text(encoding='utf-8'),
    encoding='utf-8')
print(out, out.stat().st_size)
