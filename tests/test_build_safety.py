"""Guard the protected release artifacts, the V2 shell and resource selection."""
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
from version2 import (V2_APK, V2_APK_SHA256, V2_BROWSER, V2_BROWSER_SHA256,
                      V3_APK, V3_APK_SHA256, V3_BROWSER, V3_BROWSER_SHA256,
                      V4_APK, V4_APK_SHA256, V4_BROWSER, V4_BROWSER_SHA256,
                      V5_APK, V5_APK_SHA256, V5_BROWSER, V5_BROWSER_SHA256,
                      V6_APK, V6_APK_SHA256, V6_BROWSER, V6_BROWSER_SHA256,
                      digest, ensure_v2_apk, refuse_v2_output, verify_v2_apk)

class BuildSafetyTest(unittest.TestCase):
    def test_v2_shell_is_unchanged(self):
        # The release binaries are not committed; the shell is fetched from the
        # v2-newmodels release and must match its pinned SHA-256.
        self.assertEqual(ensure_v2_apk(), V2_APK)
        self.assertEqual(V2_APK.name, 'PopAttackV2NewModels.apk')
        self.assertEqual(digest(V2_APK), V2_APK_SHA256)
        verify_v2_apk()
        with ZipFile(V2_APK) as apk:
            self.assertIsNone(apk.testzip())
        if V2_BROWSER.exists():  # optional local copy of the release asset
            self.assertEqual(digest(V2_BROWSER), V2_BROWSER_SHA256)

    def test_release_binaries_are_not_committed(self):
        tracked = subprocess.run(['git', 'ls-files', '*.apk', '*.zip'], cwd=ROOT,
                                 capture_output=True, text=True)
        if tracked.returncode == 0:
            self.assertEqual(tracked.stdout.split(), [])

    def test_v3_to_v6_official_artifacts_are_pinned_and_guarded(self):
        for artifact, expected in ((V3_APK, V3_APK_SHA256), (V3_BROWSER, V3_BROWSER_SHA256),
                                   (V4_APK, V4_APK_SHA256), (V4_BROWSER, V4_BROWSER_SHA256),
                                   (V5_APK, V5_APK_SHA256), (V5_BROWSER, V5_BROWSER_SHA256),
                                   (V6_APK, V6_APK_SHA256), (V6_BROWSER, V6_BROWSER_SHA256)):
            with self.subTest(artifact=artifact.name):
                with self.assertRaisesRegex(SystemExit, 'protected version 2/3/4/5/6'):
                    refuse_v2_output(artifact)
                if artifact.exists():  # build trees may hold only the shell
                    self.assertEqual(digest(artifact), expected)

    def test_v2_output_guard_rejects_direct_and_symlink_destinations(self):
        ensure_v2_apk()
        for artifact in (V2_APK, V2_BROWSER):
            with self.subTest(artifact=artifact), self.assertRaisesRegex(SystemExit, 'protected version 2'):
                refuse_v2_output(artifact)
        with tempfile.TemporaryDirectory() as tmp:
            alias = Path(tmp) / 'alias'
            alias.symlink_to(V2_APK)
            with self.assertRaisesRegex(SystemExit, 'protected version 2'):
                refuse_v2_output(alias)
            alias.unlink()
            os.link(V2_APK, alias)
            with self.assertRaisesRegex(SystemExit, 'protected version 2'):
                refuse_v2_output(alias)

    def test_standalone_refuses_root_and_v2_symlink(self):
        before = digest(ensure_v2_apk())
        run = subprocess.run([sys.executable, str(ROOT / 'tools/standalone.py'),
                              '--output-dir', str(ROOT)], capture_output=True, text=True)
        self.assertNotEqual(run.returncode, 0)
        self.assertIn('repository root', run.stderr)
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / 'PopAttack-browser.zip').symlink_to(V2_APK)
            run = subprocess.run([sys.executable, str(ROOT / 'tools/standalone.py'),
                                  '--output-dir', tmp], capture_output=True, text=True)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn('protected version 2', run.stderr)
        self.assertEqual(digest(V2_APK), before)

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
            (web / 'index.html').write_text('<img data-src="assets/hero-energy-idle.webp"><script src="energy-player.js"></script>')
            (web / 'style.css').write_text('')
            (web / 'assets/hero-energy-idle.webp').write_bytes(b'opaque local bytes')
            (web / 'energy-player.js').write_text('')
            index, embedded, extra = embed_canvas_sources(web)
            self.assertEqual(embedded, {'assets/hero-energy-idle.webp'})
            # Hero textures moved out of index.html into a deferred script.
            script = extra['energy-textures-full.js']
            self.assertIn(b'data:image/webp;base64,' + base64.b64encode(b'opaque local bytes'), script)
            self.assertNotIn(b'data:image/webp', index)
            self.assertIn(b'data-src="assets/hero-energy-idle.webp"', index)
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
            index, embedded, extra = embed_canvas_sources(web)
            self.assertEqual(embedded, {'assets/fuse-bomb.svg'})
            self.assertEqual(extra, {})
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
            states = ('walk-matched', 'matched-idle', 'matched-climb', 'matched-fall',
                      'matched-land', 'matched-shoot-up', 'matched-shoot-diagonal')
            names = tuple('hero-energy-' + state + suffix + '.webp'
                          for state in states for suffix in ('', '-material', '-flow'))
            names += ('title-marcos-wave.webp', 'title-marcos-still.webp')
            for name in names:
                self.assertIn(base64.b64encode((ROOT / 'web/assets' / name).read_bytes()), html)
            for marker in (b'Normal-mapped, single-sprite renderer', b'function energySoftwareWorker()',
                           b'function makeEnergySoftwareRenderer(', b'const maxRenderLong=1920,maxRenderShort=1080'):
                self.assertIn(marker, html, 'standalone must contain the current performance paths')


if __name__ == '__main__':
    unittest.main()
