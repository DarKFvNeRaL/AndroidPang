"""Immutable, signed release artifacts (V2/V3/V4/V5/V6) and safe build-output checks.

The official APKs and browser ZIPs are published as GitHub Release assets, not
committed; their SHA-256 values below (and in README.md) are the protection.
The signed V2 APK is also the Android shell that tools/package.py reuses: it is
downloaded once from the `v2-newmodels` release into build/shell/ (gitignored)
and refused unless its SHA-256 matches. Put a verified copy there to work
offline.
"""
from hashlib import sha256
import os
from pathlib import Path
import shutil
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
RELEASES = 'https://github.com/DarKFvNeRaL/AndroidPang/releases/download'
SHELL_DIR = ROOT / 'build/shell'
V2_RELEASE_URL = RELEASES + '/v2-newmodels/PopAttackV2NewModels.apk'
V2_APK = SHELL_DIR / 'PopAttackV2NewModels.apk'
V2_BROWSER = ROOT / 'PopAttackV2NewModels-browser.zip'
V2_APK_SHA256 = '0ab36b33897cff3c32bf7df409b81ebec5a71a22150d8ae3a58bfea6ce854f7a'
V2_BROWSER_SHA256 = '4cd49275757f175703f8687b2c264771a80f1d4bc6504b34c64f1fcae30af4a9'
# V3/V4 releases and the V2 browser zip were deleted from GitHub on 2026-12-10
# (user request); the pins stay so a recovered copy can still be verified.
# Version 3 (PopAttackV3official) was the official release from 2026-12-08.
# It is built from the v2 shell with the same key, and is equally untouchable.
V3_APK = ROOT / 'PopAttackV3official.apk'
V3_BROWSER = ROOT / 'PopAttackV3official-browser.zip'
V3_APK_SHA256 = 'c15fbd3f8dce50befa53cbf03e9d1779778bd2640c56d8b539cd6978760040f5'
V3_BROWSER_SHA256 = 'fdcd89346ff2ebaee012fbbb48f877551e9f1eb75a9a40c567da230a595105f3'
# Version 4 (PopAttackV4official) was the official release from 2026-12-08 (the
# PopAttackV3-tweak7 build, byte-identical). Same shell and key; untouchable.
V4_APK = ROOT / 'PopAttackV4official.apk'
V4_BROWSER = ROOT / 'PopAttackV4official-browser.zip'
V4_APK_SHA256 = '171868e669324b448e68310e6c5ab288235dcb56383ccba85ff586a47d937d40'
V4_BROWSER_SHA256 = '41da653666d42282f72e3ec270cf1dc29b14eeb43893d4de6315d190c6b73119'
# Version 5 (PopAttackV5official) is the previous official release (the
# PopAttackV4-tweak2 round 17 build, byte-identical). Same shell and key; untouchable.
V5_APK = ROOT / 'PopAttackV5official.apk'
V5_BROWSER = ROOT / 'PopAttackV5official-browser.zip'
V5_APK_SHA256 = '500a0eafd3ebb12ee06e2857d51fbb4916b0315b6db7b96d1f96309ac7cb7c79'
V5_BROWSER_SHA256 = '1090f796a06d3f796e96301277b7d66f26c243c6cf58234c0f27c723b54d1dec'
# Version 6 (PopAttackV6) is the current official release (V5 + the
# PopAttackV5-tweak1 work: cosmic title, tutorial, Kika step). Same shell and key; untouchable.
V6_APK = ROOT / 'PopAttackV6.apk'
V6_BROWSER = ROOT / 'PopAttackV6-browser.zip'
V6_APK_SHA256 = 'fe236777c1c0c130898c089362a2c88f04101133801405d453dea870a3a2d3d0'
V6_BROWSER_SHA256 = 'd08f5e2d25634c8c41da55141f6e45f4a651380f7e85de3e3784d9d9027d5647'

PROTECTED_NAMES = frozenset(p.name for p in (V2_APK, V2_BROWSER, V3_APK, V3_BROWSER, V4_APK, V4_BROWSER, V5_APK, V5_BROWSER, V6_APK, V6_BROWSER))


def digest(path: Path) -> str:
    value = sha256()
    with path.open('rb') as data:
        for block in iter(lambda: data.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def ensure_v2_apk() -> Path:
    """Download the V2 shell from its release if it is not cached; verify it."""
    if not V2_APK.exists():
        V2_APK.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=V2_APK.parent, delete=False) as tmp:
            try:
                with urllib.request.urlopen(V2_RELEASE_URL, timeout=300) as remote:
                    shutil.copyfileobj(remote, tmp)
            except OSError as error:
                os.unlink(tmp.name)
                raise SystemExit(f'version 2 APK is missing and could not be downloaded ({error})')
        if digest(Path(tmp.name)) != V2_APK_SHA256:
            os.unlink(tmp.name)
            raise SystemExit('downloaded version 2 APK has changed; refusing to build')
        os.chmod(tmp.name, 0o644)
        os.replace(tmp.name, V2_APK)
    return V2_APK


def verify_v2_apk(path: Path = None, expected: str = None) -> None:
    """Do not build from a missing or silently replaced Android shell."""
    if path is None and V2_APK == SHELL_DIR / 'PopAttackV2NewModels.apk':
        ensure_v2_apk()
    path = Path(path) if path else V2_APK
    expected = expected or V2_APK_SHA256
    if not path.is_file() or digest(path) != expected:
        raise SystemExit('version 2 APK is missing or has changed; refusing to build')


def refuse_v2_output(path: Path) -> None:
    """Protect the v2, v3, v4, v5 and v6 deliverables, including symlink and hardlink aliases."""
    candidate = Path(path)
    if candidate.name in PROTECTED_NAMES:
        raise SystemExit('refusing to overwrite a protected version 2/3/4/5/6 artifact')
    for artifact in (V2_APK, V2_BROWSER, V3_APK, V3_BROWSER, V4_APK, V4_BROWSER, V5_APK, V5_BROWSER, V6_APK, V6_BROWSER):
        if (candidate.resolve() == artifact.resolve() or
                candidate.exists() and artifact.exists() and candidate.samefile(artifact)):
            raise SystemExit('refusing to overwrite a protected version 2/3/4/5/6 artifact')


if __name__ == '__main__':
    print(ensure_v2_apk())
