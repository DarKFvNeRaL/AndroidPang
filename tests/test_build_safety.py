"""Guard the protected backups and resource-selection behavior."""
import base64
import hashlib
import os
import re
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from web_assets import embed_canvas_sources, referenced_files

BACKUPS = {
    'PopAttack-test.apk': '266acd96b86671a938922a3b8f8ce06f19bf22963044722f4b63b84fa9db991c',
    'popattack4k.apk': '937fedbf634487e9574a22e260f44100580daf92cb8d22f55db68ee74b95cab5',
    'PopAttack-browser.zip': '6ab12222a3eb25fab747dc66f5655fcde052f0ea1fcf5d81057102526aba0de8',
    'Pop-Panic.apk': '81dad0a07585d23dd7d06927e6ec0c0ce02c386dab2474baab9b27bb14fc536a',
    'PopAttack-no-player.apk': '7f85b2849eec00501d52cec62256a19b8ccbb0f426e2f01cc8fc5fa5b8ff1791',
    'PopAttack-no-player-browser.zip': '92db302311a9a5bd4faeefb6ae2a6dcc9c889c95252824e2555ddc93380e4000',
    'PopAttack-walking-model.apk': '33b68d5b2d51f5f7eaa0e0940c8d29b81d4543eda7c4dd8b62eee74d31101e18',
    'PopAttack-walking-model-browser.zip': '6f24538feab216bd1cc05ca6ff72603ef76694c4b178e5f5e574573acfc996c8',
    'PopAttack-marcos-static.apk': '55980b7f32ac0fef750f9994b0c948edc90a18a142a309f54f812dcfb3367f33',
    'PopAttack-marcos-static-browser.zip': 'f57b0d2a5b90943bc55186ea03679176fa92dd0425689d7b75f3c6cdf67be2c3',
    'PopAttack-marcos-animated.apk': '697dfc56250872882792eb44c20933d3e49e2f54266530f646d4dabc8cdedd3f',
    'PopAttack-marcos-animated-browser.zip': 'b1830477d686330a97799c910856113a33d890a182bc381f2e5e8b11470820e6',
    'PopAttack-arena-player.apk': '9f69fe2d597646fec6d370dcc38c41603667cd5bd0a60e3fd807a12e58f544d0',
    'PopAttack-arena-player-browser.zip': 'e83e1ab9c650109b90850e181c9963b2924a0cf7e8969fd4b3f1c10717d1dcf7',
    'PopAttack-2d-character.apk': 'b0cd3ec4002e9992f87b7f90122806b654e3f39c4141109c9887b4249d5e1201',
    'PopAttack-2d-character-browser.zip': 'ac6ff7584295063262ffdfa2d64f29107ec8a2ad52376eb2ee4103f50edc1e19',
    'PopAttack-2d-character-v2.apk': '27fd39d30eba6822ae99cc01ad93c13d8d800453aee30571322d2c441f73ece6',
    'PopAttack-2d-character-v2-browser.zip': 'feb7bd6a3217344934d0f527728cb9d4c8944e0c5c5d0304e443e0439c3590a9',
    'PopAttack-2d-character-v3.apk': 'c1c7404713549338b544a88c1f5341040b7c59700b4a4a204dad335c6e5707ed',
    'PopAttack-2d-character-v3-browser.zip': 'b25f7937af63e928ddc1f442d56ccffb12b8d15bc3ad8d069ac6e1b9f64cc596',
    'PopAttack-2d-character-v4.apk': 'af97de3a2331d883fbdff99803ea6f8812ee951825661b8ee9b34d27ea7abbf7',
    'PopAttack-2d-character-v4-browser.zip': 'd9c9df7a4ca69d399384b984d0c1dc25f7fc61ea34951913d360be69236637dc',
    'PopAttack-motion-browser.zip': '04e890134f11405af3877149468c2ea6a8417da8aaa6762e31283f13145f18b9',
    'PopAttack-motion.html': '44a39d63ed06c96d1386c9e0e6df4f02e278a2c82433c90c24a2833edf9f4dc6',
    'Energy-character-motion-WIP.zip': 'ffcc6e67e8e3069c6353286782f26b8caa875a57ae1b7ed116e19fedf3f254c7',
    'Energy-character-motion-WIP-v2.zip': '487e3e7eb6abb2471374edd4c35555d2016bffccd4f04b86e2c3b5cd30ca54ca',
    'PopAttack-energy-character-WIP.apk': '617e159897ccd24df58fdc750b96c3ed30ec63b39d4352bccd3f7790be910c42',
    'PopAttack-energy-character-WIP-browser.zip': 'ee8bed66f72f9a7a73c362f51d64f5029a4c23531b621328458ce4640fda3f26',
    'PopAttack-energy-1080p-performance-test.apk': '2d0b298b0f56c39a08e8fe83e58a7cc5421be69ca90c7c5213d80131626f4ae8',
    'PopAttack-energy-1080p-performance-test-browser.zip': '61d6781c15ece04ad77d0a014a736c2a4cc55ddcf4d05d4a05255944017e9273',
    'PopAttack-energy-directional-beams-test.apk': 'bc3812bbb0e0fcf67a33285363449a74ccfab5fd17ab9a6e53aeae7fff016aba',
    'PopAttack-energy-directional-beams-test-browser.zip': 'fa7e9062e1042ba82544117a690f920a52328bf4c734d8e4f8e56d392b7b2d8e',
    'PopAttack-energy-motion-revisions-test.apk': 'ca3d408854715a06d9937ff888fef916902715cdd54eb569b5852e2f999c2513',
    'PopAttack-energy-motion-revisions-test-browser.zip': '937e88d14a07a5b016b0c92b32d90797fcedf7da06b53d0ef24e3c6b7fe77ec1',
    'PopAttack-energy-matched-walk-test.apk': '468534db2026139bb5b1b98101ebfc5625dd51849995a2c1de8090382a3697ec',
    'PopAttack-energy-matched-walk-test-browser.zip': '25dfcaa2dc9aef95557a326be4cc2a37d2d5dcb64a3f0d23e3c52210f2ac48b1',
    'PopAttack-energy-gull-ladder-match-test.apk': 'abfc58f89225686b3223bdacece6e864526073fc014f3d2daa628cf259887124',
    'PopAttack-energy-gull-ladder-match-test-browser.zip': '7fec6ec2c0477c73ecb1ec19cb9839ba41d9d63ec36888aa8d71820fbed12165',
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

    def test_preserved_rifle_motion_assets_match_the_reviewed_study(self):
        run = subprocess.run([sys.executable, str(ROOT / 'tools/install_motion_assets.py'),
                              '--check'], capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)

    def test_standalone_zip_matches_html_and_has_no_old_entry_points(self):
        out = Path(os.environ.get('BROWSER_UNDER_TEST', ROOT / 'build/energy-gull-ladder-match-browser'))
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
                           b'function makeEnergySoftwareRenderer(', b'const maxRenderLong=1920,maxRenderShort=1080'):
                self.assertIn(marker, html, 'standalone must contain the current performance paths')
            self.assertNotIn(base64.b64encode((ROOT / 'web/assets/hero-motion-climb.webp').read_bytes()), html)


if __name__ == '__main__':
    unittest.main()
