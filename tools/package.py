"""Build an unsigned APK from the original Android shell and editable web game."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import struct

from web_assets import embed_energy_textures, referenced_files
from model_assets import MODEL_ARCHIVE, MODEL_SCRIPT, embedded_script

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
OUT = ROOT / 'build/PopAttack-unsigned.apk'


def add(archive, name, data, compression):
    info = ZipInfo(name)
    info.compress_type = compression
    if compression == ZIP_STORED:
        # Align uncompressed resources to a 4-byte boundary in the local header.
        offset = archive.fp.tell() + 30 + len(name.encode())
        if offset % 4:
            pad = -offset % 4
            info.extra = struct.pack('<HH', 0xffff, pad) + bytes(pad)
    archive.writestr(info, data)


if __name__ == '__main__':
    OUT.parent.mkdir(exist_ok=True)
    assets = referenced_files(WEB)
    embedded_index, embedded_textures = embed_energy_textures(WEB, assets)
    with ZipFile(ROOT / 'Pop-Panic.apk') as original, ZipFile(OUT, 'w') as out:
        for item in original.infolist():
            if not item.filename.startswith(('assets/', 'META-INF/')):
                data = (ROOT / 'android/menu-audio.dex').read_bytes() if item.filename == 'classes.dex' else original.read(item)
                if item.filename == 'AndroidManifest.xml':
                    # Equal UTF-8 and UTF-16 lengths preserve binary XML pool offsets.
                    label = 'Pop Panic!\0'.encode('utf-16le')
                    assert data.count(label) == 1
                    data = data.replace(label, 'POP ATTACK\0'.encode('utf-16le'))
                add(out, item.filename, data, item.compress_type)
        for relative in assets:
            # File-origin fetch differs across Android WebViews. Embed the model
            # losslessly in the descriptor instead of storing a duplicate archive.
            if relative == MODEL_ARCHIVE or relative in embedded_textures:
                continue
            path = WEB / relative
            data = (embedded_index if relative == 'index.html' else
                    embedded_script(WEB) if relative == MODEL_SCRIPT else path.read_bytes())
            # Android's media loader can seek directly within uncompressed assets.
            add(out, 'assets/' + relative, data,
                ZIP_STORED if path.suffix == '.mp3' else ZIP_DEFLATED)
    print(OUT)
