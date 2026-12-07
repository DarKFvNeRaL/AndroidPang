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
    """Protect both v2 deliverables, including symlink and hardlink aliases."""
    candidate = Path(path)
    for artifact in (V2_APK, V2_BROWSER):
        if (candidate.resolve() == artifact.resolve() or
                candidate.exists() and artifact.exists() and candidate.samefile(artifact)):
            raise SystemExit('refusing to overwrite a protected version 2 artifact')
