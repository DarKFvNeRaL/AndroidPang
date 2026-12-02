"""Recreate the minimal unpatched input for the optional native-dex generator.

The original distributable APK is not needed. Its unpatched classes.dex is
retained as a small source input; manifest and resources come from immutable v1.
The temporary reconstructed shell is not a release or a signed APK.
"""
from pathlib import Path
from zipfile import ZipFile

from version1 import ROOT, V1_APK, digest, refuse_v1_output, verify_v1_apk

BASE_DEX = ROOT / 'android/base-shell.dex'
BASE_DEX_SHA256 = '7cc2ee5ed6590aee4dbeec45cdf6b82c69f11c3ed9a4be03da7eae0aaa4c6115'


def write_native_source_shell(output: Path) -> None:
    verify_v1_apk()
    refuse_v1_output(output)
    if not BASE_DEX.is_file() or digest(BASE_DEX) != BASE_DEX_SHA256:
        raise SystemExit('unpatched native source dex is missing or has changed')
    old_label = 'Pop Panic!\0'.encode('utf-16le')
    current_label = 'POP ATTACK\0'.encode('utf-16le')
    with ZipFile(V1_APK) as source, ZipFile(output, 'w') as result:
        for info in source.infolist():
            if info.filename.startswith(('assets/', 'META-INF/')):
                continue
            data = BASE_DEX.read_bytes() if info.filename == 'classes.dex' else source.read(info)
            if info.filename == 'AndroidManifest.xml':
                if data.count(current_label) != 1:
                    raise ValueError('unexpected version 1 manifest label')
                data = data.replace(current_label, old_label)
            result.writestr(info, data)
