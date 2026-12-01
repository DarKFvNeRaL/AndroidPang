"""Immutable, signed version-1 artifacts and safe build-output checks."""
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V1_APK = ROOT / 'PopAttack-energy-gull-ladder-match-test.apk'
V1_BROWSER = ROOT / 'PopAttack-energy-gull-ladder-match-test-browser.zip'
V1_APK_SHA256 = 'abfc58f89225686b3223bdacece6e864526073fc014f3d2daa628cf259887124'
V1_BROWSER_SHA256 = '7fec6ec2c0477c73ecb1ec19cb9839ba41d9d63ec36888aa8d71820fbed12165'


def digest(path: Path) -> str:
    value = sha256()
    with path.open('rb') as data:
        for block in iter(lambda: data.read(1024 * 1024), b''):
            value.update(block)
    return value.hexdigest()


def verify_v1_apk() -> None:
    """Do not build from a missing or silently replaced v1 Android shell."""
    if not V1_APK.is_file() or digest(V1_APK) != V1_APK_SHA256:
        raise SystemExit('version 1 APK is missing or has changed; refusing to build')


def refuse_v1_output(path: Path) -> None:
    """Protect both v1 deliverables, including symlink and hardlink aliases."""
    candidate = Path(path)
    for artifact in (V1_APK, V1_BROWSER):
        if (candidate.resolve() == artifact.resolve() or
                candidate.exists() and artifact.exists() and candidate.samefile(artifact)):
            raise SystemExit('refusing to overwrite a protected version 1 artifact')
