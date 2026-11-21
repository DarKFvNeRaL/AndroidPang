"""Build an unsigned APK from the original Android shell and editable web game."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import struct

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
OUT = ROOT / 'build/Pop-Panic-unsigned.apk'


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
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sculpt-test", action="store_true", help="build the separate mobile sculpt variant")
    overlay = {}
    if parser.parse_args().sculpt_test:
        from sculpt_variant import sculpt_assets
        overlay = sculpt_assets(ROOT)
        OUT = ROOT / "build/sculpt-test-unsigned.apk"
    OUT.parent.mkdir(exist_ok=True)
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
                if relative in overlay:
                    continue
                name = 'assets/' + relative
                # Android's media loader can seek directly within uncompressed assets.
                add(out, name, path.read_bytes(), ZIP_STORED if path.suffix == '.mp3' else ZIP_DEFLATED)
        for name, data in sorted(overlay.items()):
            add(out, "assets/" + name, data, ZIP_DEFLATED)
    print(OUT)
