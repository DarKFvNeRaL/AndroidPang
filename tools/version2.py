"""Immutable, signed version-2 artifacts (PopAttackV2NewModels) and safe build-output checks.

Version 2 replaces version 1 as the protected release. Its signed APK is also
the Android shell that tools/package.py reuses for later builds.
"""
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V2_APK = ROOT / 'PopAttackV2NewModels.apk'
V2_BROWSER = ROOT / 'PopAttackV2NewModels-browser.zip'
V2_APK_SHA256 = '0ab36b33897cff3c32bf7df409b81ebec5a71a22150d8ae3a58bfea6ce854f7a'
V2_BROWSER_SHA256 = '4cd49275757f175703f8687b2c264771a80f1d4bc6504b34c64f1fcae30af4a9'
# Version 3 (PopAttackV3official) is the current official release. It is
# built from the v2 shell with the same key, and is equally untouchable.
V3_APK = ROOT / 'PopAttackV3official.apk'
V3_BROWSER = ROOT / 'PopAttackV3official-browser.zip'
V3_APK_SHA256 = 'c15fbd3f8dce50befa53cbf03e9d1779778bd2640c56d8b539cd6978760040f5'
V3_BROWSER_SHA256 = 'fdcd89346ff2ebaee012fbbb48f877551e9f1eb75a9a40c567da230a595105f3'


def digest(path: Path) -> str:
    value = sha256()
    with path.open('rb') as data:
        for block in iter(lambda: data.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def verify_v2_apk(path: Path = None, expected: str = None) -> None:
    """Do not build from a missing or silently replaced Android shell."""
    path = Path(path) if path else V2_APK
    expected = expected or V2_APK_SHA256
    if not path.is_file() or digest(path) != expected:
        raise SystemExit('version 2 APK is missing or has changed; refusing to build')


def refuse_v2_output(path: Path) -> None:
    """Protect the v2 and v3 deliverables, including symlink and hardlink aliases."""
    candidate = Path(path)
    for artifact in (V2_APK, V2_BROWSER, V3_APK, V3_BROWSER):
        if (candidate.resolve() == artifact.resolve() or
                candidate.exists() and artifact.exists() and candidate.samefile(artifact)):
            raise SystemExit('refusing to overwrite a protected version 2/3 artifact')
