"""Guard the protected backups and resource-selection behavior."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from web_assets import referenced_files

BACKUPS = {
    'PopAttack-test.apk': '266acd96b86671a938922a3b8f8ce06f19bf22963044722f4b63b84fa9db991c',
    'popattack4k.apk': '937fedbf634487e9574a22e260f44100580daf92cb8d22f55db68ee74b95cab5',
    'PopAttack-browser.zip': '6ab12222a3eb25fab747dc66f5655fcde052f0ea1fcf5d81057102526aba0de8',
    'Pop-Panic.apk': '81dad0a07585d23dd7d06927e6ec0c0ce02c386dab2474baab9b27bb14fc536a',
}


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as data:
        for chunk in iter(lambda: data.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


class BuildSafetyTest(unittest.TestCase):
    def test_backups_and_original_shell_are_unchanged(self):
        for path, expected in BACKUPS.items():
            with self.subTest(path=path):
                self.assertEqual(digest(ROOT / path), expected)

    def test_standalone_refuses_the_protected_root_zip(self):
        original = digest(ROOT / 'PopAttack-browser.zip')
        run = subprocess.run([sys.executable, str(ROOT / 'tools/standalone.py'),
                              '--output-dir', str(ROOT)], capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0)
        self.assertIn('preserved backup', run.stderr)
        self.assertEqual(digest(ROOT / 'PopAttack-browser.zip'), original)

    def test_unreferenced_local_files_are_not_package_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            web = Path(tmp)
            (web / 'assets').mkdir()
            (web / 'index.html').write_text('<link href="style.css"><img data-src="assets/needed.webp">')
            (web / 'style.css').write_text('')
            (web / 'assets/needed.webp').write_bytes(b'needed')
            (web / 'assets/stale.glb').write_bytes(b'stale model')
            self.assertEqual(set(referenced_files(web)), {'index.html', 'style.css', 'assets/needed.webp'})
            (web / 'index.html').write_text('<script src="../escape.js"></script>')
            with self.assertRaises(ValueError):
                referenced_files(web)

    def test_standalone_zip_matches_html_and_has_no_old_entry_points(self):
        out = ROOT / 'build/browser'
        with ZipFile(out / 'PopAttack-browser.zip') as zf:
            self.assertEqual(zf.namelist(), ['PopAttack.html'])
            html = zf.read('PopAttack.html')
            self.assertEqual(html, (out / 'PopAttack.html').read_bytes())
            for text in (b'marcos3d', b'hero-3d', b'title-marcos',
                         b'walkingmarcostest', b'sculpt-play', b'drawplayershadow'):
                self.assertNotIn(text, html.lower())


if __name__ == '__main__':
    unittest.main()
