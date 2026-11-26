"""Build an unsigned APK from the original Android shell and editable web game."""
import base64
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import struct
from build_marcos_game_data import embedded_script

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


INLINE = ()
# These old Marco drawings are no longer loaded. Keep their source files in the
# repository, but don't ship them as alternative hero art in the APK.
OLD_MARCO_ASSETS = {
    'assets/hero-stand.webp', 'assets/hero-stand-alpha.png',
    'assets/hero-run.webp', 'assets/hero-idle.webp', 'assets/hero-shoot.webp',
    'assets/hero-art.json', 'assets/hero-sprite.json',
}
# These historical source images are not referenced by the current game. Keep
# them in the repository, but omit unused copies from the signed APK.
UNUSED_HISTORICAL_ASSETS = {
    'assets/title-hero-wave.webp', 'assets/harbor-dog.webp', 'assets/dog-sit.webp',
}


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
                if relative in INLINE or relative in OLD_MARCO_ASSETS or relative in UNUSED_HISTORICAL_ASSETS:
                    continue
                if relative.endswith('.glb'):
                    continue  # The exact original is embedded in marcos3d-data.js.
                if relative == 'marcos3d-data.js':
                    data = embedded_script()
                elif relative == 'index.html':
                    data = index_html
                else:
                    data = path.read_bytes()
                # Android's media loader can seek directly within uncompressed assets.
                add(out, name, data, ZIP_STORED if path.suffix == '.mp3' else ZIP_DEFLATED)
    print(OUT)
