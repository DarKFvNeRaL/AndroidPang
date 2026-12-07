"""Protect the v1-based Android shell and its optional source-dex input."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import native_shell
import version2


class NativeShellTest(unittest.TestCase):
    def test_optional_native_source_shell_reconstructs_original_inputs(self):
        expected = {
            'AndroidManifest.xml': '62316288200c7b30beabc4ebedd929c24697b6f693da2f59fe0e196e7a4980b1',
            'classes.dex': '7cc2ee5ed6590aee4dbeec45cdf6b82c69f11c3ed9a4be03da7eae0aaa4c6115',
            'res/drawable/pop_icon.xml': '9965ce60f31d207e4ed7aaa9f9479d786ddad7e23a3b0d74bac07b90ead29c1f',
            'resources.arsc': 'c7eb4d48f56a82a19128a98d632c580019e451e96fe3e14bb3f9a4b0b466f759',
        }
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / 'source-shell.apk'
            native_shell.write_native_source_shell(archive)
            with ZipFile(archive) as zf:
                self.assertEqual(set(zf.namelist()), set(expected))
                self.assertIsNone(zf.testzip())
                for name, digest in expected.items():
                    self.assertEqual(hashlib.sha256(zf.read(name)).hexdigest(), digest, name)

    def test_missing_or_modified_v2_stops_build(self):
        with tempfile.TemporaryDirectory() as tmp:
            bad = Path(tmp) / 'v1.apk'
            for contents in (None, b'not the protected version one'):
                if contents is not None:
                    bad.write_bytes(contents)
                with patch.object(version2, 'V2_APK', bad), self.assertRaisesRegex(SystemExit, 'missing or has changed'):
                    version2.verify_v2_apk()

    def test_new_package_uses_v2_shell_and_current_native_dex(self):
        subprocess.run([sys.executable, str(ROOT / 'tools/package.py')], check=True,
                       capture_output=True, text=True)
        with ZipFile(version2.V2_APK) as v1, ZipFile(ROOT / 'build/PopAttack-unsigned.apk') as rebuilt:
            names = [name for name in v1.namelist() if not name.startswith(('assets/', 'META-INF/'))]
            self.assertEqual(set(names), {'AndroidManifest.xml', 'classes.dex',
                                          'res/drawable/pop_icon.xml', 'resources.arsc'})
            for name in names:
                expected = (ROOT / 'android/menu-audio.dex').read_bytes() if name == 'classes.dex' else v1.read(name)
                self.assertEqual(rebuilt.read(name), expected, name)
            self.assertIsNone(rebuilt.testzip())
        self.assertEqual(version2.digest(version2.V2_APK), version2.V2_APK_SHA256)


if __name__ == '__main__':
    unittest.main()
