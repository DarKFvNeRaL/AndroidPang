"""Guard immutable version 1 and resource-selection behavior."""
import base64
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from web_assets import embed_canvas_sources, referenced_files
from version1 import (V1_APK, V1_APK_SHA256, V1_BROWSER, V1_BROWSER_SHA256,
                      digest, refuse_v1_output, verify_v1_apk)

class BuildSafetyTest(unittest.TestCase):
    def test_v1_artifacts_are_unchanged(self):
        self.assertEqual(V1_APK.name, 'PopAttackV1.apk')
        self.assertEqual(digest(V1_APK), V1_APK_SHA256)
        self.assertEqual(digest(V1_BROWSER), V1_BROWSER_SHA256)
        verify_v1_apk()
        with ZipFile(V1_APK) as apk, ZipFile(V1_BROWSER) as browser:
            self.assertIsNone(apk.testzip())
            self.assertEqual(browser.namelist(), ['PopAttack.html'])
            self.assertIsNone(browser.testzip())

    def test_v1_output_guard_rejects_direct_and_symlink_destinations(self):
        for artifact in (V1_APK, V1_BROWSER):
            with self.subTest(artifact=artifact), self.assertRaisesRegex(SystemExit, 'protected version 1'):
                refuse_v1_output(artifact)
        with tempfile.TemporaryDirectory() as tmp:
            alias = Path(tmp) / 'alias'
            alias.symlink_to(V1_APK)
            with self.assertRaisesRegex(SystemExit, 'protected version 1'):
                refuse_v1_output(alias)
            alias.unlink()
            os.link(V1_APK, alias)
            with self.assertRaisesRegex(SystemExit, 'protected version 1'):
                refuse_v1_output(alias)

    def test_standalone_refuses_root_and_v1_symlink(self):
        before = digest(V1_BROWSER)
        run = subprocess.run([sys.executable, str(ROOT / 'tools/standalone.py'),
                              '--output-dir', str(ROOT)], capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0)
        self.assertIn('repository root', run.stderr)
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / 'PopAttack-browser.zip').symlink_to(V1_BROWSER)
            run = subprocess.run([sys.executable, str(ROOT / 'tools/standalone.py'),
                                  '--output-dir', tmp], capture_output=True, text=True)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn('protected version 1', run.stderr)
        self.assertEqual(digest(V1_BROWSER), before)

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

    def test_gpu_textures_are_embedded_for_restricted_file_origin(self):
        with tempfile.TemporaryDirectory() as tmp:
            web = Path(tmp)
            (web / 'assets').mkdir()
            (web / 'index.html').write_text('<img data-src="assets/hero-energy-idle.webp">')
            (web / 'style.css').write_text('')
            (web / 'assets/hero-energy-idle.webp').write_bytes(b'opaque local bytes')
            index, embedded = embed_canvas_sources(web)
            self.assertEqual(embedded, {'assets/hero-energy-idle.webp'})
            self.assertIn(b'data:image/webp;base64,' + base64.b64encode(b'opaque local bytes'), index)
            self.assertNotIn(b'data-src="assets/hero-energy-idle.webp"', index)
            (web / 'index.html').write_text('<img data-src="assets/hero-energy-idle.webp">' * 2)
            with self.assertRaises(ValueError):
                embed_canvas_sources(web)

    def test_crate_snapshot_sources_are_embedded_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            web = Path(tmp)
            (web / 'assets').mkdir()
            (web / 'index.html').write_text('<img src="assets/fuse-bomb.svg">')
            (web / 'style.css').write_text('')
            (web / 'assets/fuse-bomb.svg').write_bytes(b'<svg/>')
            index, embedded = embed_canvas_sources(web)
            self.assertEqual(embedded, {'assets/fuse-bomb.svg'})
            self.assertIn(b'data:image/svg+xml;base64,' + base64.b64encode(b'<svg/>'), index)
            self.assertNotIn(b'src="assets/fuse-bomb.svg"', index)
            # Refuse to omit the independent file if another consumer needs it.
            (web / 'style.css').write_text('a{background:url(assets/fuse-bomb.svg)}')
            with self.assertRaises(ValueError):
                embed_canvas_sources(web)

    def test_standalone_zip_matches_html_and_has_no_old_entry_points(self):
        out = Path(os.environ.get('BROWSER_UNDER_TEST', ROOT / 'build/browser'))
        with ZipFile(out / 'PopAttack-browser.zip') as zf:
            self.assertEqual(zf.namelist(), ['PopAttack.html'])
            html = zf.read('PopAttack.html')
            self.assertEqual(html, (out / 'PopAttack.html').read_bytes())
            for text in (b'walkingmarcostest', b'sculpt-play', b'WalkingModel', b'MarcosModel'):
                self.assertNotIn(text.lower(), html.lower())
            states = ('walk-matched', 'matched-idle', 'matched-climb', 'matched-descend',
                      'matched-shoot-up', 'matched-shoot-diagonal', 'matched-turn-front',
                      'matched-turn-back', 'matched-raise-both', 'matched-ladder-mid')
            names = tuple('hero-energy-' + state + suffix + '.webp'
                          for state in states for suffix in ('', '-material', '-flow'))
            names += ('title-marcos-wave.webp', 'title-marcos-still.webp')
            for name in names:
                self.assertIn(base64.b64encode((ROOT / 'web/assets' / name).read_bytes()), html)
            for marker in (b'Normal-mapped, single-sprite renderer', b'function energySoftwareWorker()',
                           b'function makeEnergySoftwareRenderer(', b'function renderLimits(){return render720?[1280,720]:[1920,1080];}'):
                self.assertIn(marker, html, 'standalone must contain the current performance paths')


if __name__ == '__main__':
    unittest.main()
