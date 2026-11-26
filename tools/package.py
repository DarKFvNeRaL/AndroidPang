"""Build an unsigned APK from the original Android shell and editable web game."""
import base64
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import struct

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


# Nothing needs a data URI any more: the WebGL sculpt is no longer loaded, and
# Marco plus Kika are drawn from ordinary <img> atlases that decode lazily.
INLINE = ()


def inline_textures(html):
    for name in INLINE:
        uri = 'data:image/webp;base64,' + base64.b64encode(
            (WEB / 'assets' / name).read_bytes()).decode('ascii')
        html = html.replace(f'assets/{name}', uri)
    return html.encode()


if __name__ == '__main__':
    OUT.parent.mkdir(exist_ok=True)
    index_html = inline_textures((WEB / 'index.html').read_text())
    with ZipFile(ROOT / 'Pop-Panic.apk') as original, ZipFile(OUT, 'w') as out:
        for item in original.infolist():
            if not item.filename.startswith(('assets/', 'META-INF/')):
                data=(ROOT/'android/menu-audio.dex').read_bytes() if item.filename=='classes.dex' else original.read(item)
                if item.filename == 'AndroidManifest.xml':
                    # Equal UTF-8 and UTF-16 lengths preserve binary XML pool offsets.
                    label = 'Pop Panic!\0'.encode('utf-16le')
                    assert data.count(label) == 1
                    data = data.replace(label, 'POP ATTACK\0'.encode('utf-16le'))
                add(out, item.filename, data, item.compress_type)
        for path in sorted(WEB.rglob('*')):
            if path.is_file():
                relative = path.relative_to(WEB).as_posix()
                name = 'assets/' + relative
                if relative in INLINE:
                    continue  # Already embedded in index.html above.
                if relative.endswith('.glb'):
                    # The GLBs are build inputs, not runtime assets: the hero is
                    # baked from them into hero-3d.webp by tools/build_hero_3d.py.
                    # Shipping them would add ~20 MB to every download for no
                    # benefit, so they are skipped here.
                    continue
                data = path.read_bytes()
                if relative == 'index.html':
                    data = index_html
                # Android's media loader can seek directly within uncompressed assets.
                add(out, name, data, ZIP_STORED if path.suffix == '.mp3' else ZIP_DEFLATED)
    print(OUT)
