"""Build a new unsigned APK from the immutable v2 shell and editable web game.

The Android shell (manifest, resources, icon) comes from the protected
PopAttackV2NewModels.apk, downloaded from its GitHub release into build/shell/
and verified by SHA-256 (see tools/version2.py). `--shell PATH --shell-sha256 HEX` builds from another
verified APK instead; it was used once to build v2 itself from the v1 shell."""
import argparse
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import struct

from web_assets import embed_canvas_sources, referenced_files
from version2 import ensure_v2_apk, refuse_v2_output, verify_v2_apk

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
    # V2 is read-only: validate the shell's signed bytes first and never use
    # either v2 deliverable as an output, including through an existing symlink.
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--shell', type=Path, help='verified APK to take the Android shell from (default: v2)')
    parser.add_argument('--shell-sha256', help='required SHA-256 of --shell')
    args = parser.parse_args()
    if args.shell and not args.shell_sha256:
        parser.error('--shell needs --shell-sha256')
    shell = args.shell or ensure_v2_apk()
    verify_v2_apk(shell, args.shell_sha256)
    refuse_v2_output(OUT)
    OUT.parent.mkdir(exist_ok=True)
    assets = referenced_files(WEB)
    embedded_index, embedded_sources, extra_files = embed_canvas_sources(WEB, assets)
    with ZipFile(shell) as original, ZipFile(OUT, 'w') as out:
        for item in original.infolist():
            if not item.filename.startswith(('assets/', 'META-INF/')):
                data = (ROOT / 'android/menu-audio.dex').read_bytes() if item.filename == 'classes.dex' else original.read(item)
                if item.filename == 'AndroidManifest.xml':
                    # The v1 shell already has the correct binary-XML label.
                    assert data.count('POP ATTACK\0'.encode('utf-16le')) == 1
                add(out, item.filename, data, item.compress_type)
        for relative in assets:
            if relative in embedded_sources:
                continue
            path = WEB / relative
            data = embedded_index if relative == 'index.html' else path.read_bytes()
            # Android's media loader can seek directly within uncompressed assets.
            add(out, 'assets/' + relative, data,
                ZIP_STORED if path.suffix in ('.mp3', '.opus') else ZIP_DEFLATED)
        for name, data in sorted(extra_files.items()):
            add(out, 'assets/' + name, data, ZIP_DEFLATED)
    print(OUT)
