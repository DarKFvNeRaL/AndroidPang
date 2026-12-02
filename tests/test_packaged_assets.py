"""Validate a newly built APK's offline resources and selected 2D character.

Run after tools/package.py. Set APK_UNDER_TEST to test a signed APK instead.
The preserved root APKs are deliberately not the default test subject.
"""
import base64
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import sys
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
APK = Path(os.environ.get('APK_UNDER_TEST', ROOT / 'build/PopAttack-unsigned.apk'))
sys.path.insert(0, str(ROOT / 'tools'))
from web_assets import CRATE_ICON_SOURCES, embed_canvas_sources
from version1 import V1_APK


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if (name in ('src', 'data-src', 'href') and value and
                    not value.startswith(('#', 'data:', 'http:', 'https:', 'mailto:'))):
                self.paths.add(value)


def web_references():
    parser = References()
    parser.feed((WEB / 'index.html').read_text(encoding='utf-8'))
    for url in re.findall(r'url\(([^)]+)\)', (WEB / 'style.css').read_text(encoding='utf-8')):
        url = url.strip(' "\'')
        if url.startswith('assets/'):
            parser.paths.add(url)
    parser.paths.update(('index.html', 'style.css'))
    parser.paths.update(p.relative_to(WEB).as_posix() for p in (WEB / 'assets').glob('*-license.txt'))
    return parser.paths


class PackagedAssetsTest(unittest.TestCase):
    def test_referenced_files_exist(self):
        missing = sorted(path for path in web_references() if not (WEB / path).is_file())
        self.assertEqual(missing, [])

    def test_package_matches_referenced_sources(self):
        embedded_index, sources = embed_canvas_sources(WEB)
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            actual = {name.removeprefix('assets/') for name in names if name.startswith('assets/')}
            self.assertEqual(actual, web_references() - sources)
            for path in sorted(actual):
                with self.subTest(path=path):
                    expected = embedded_index if path == 'index.html' else (WEB / path).read_bytes()
                    self.assertEqual(apk.read('assets/' + path), expected)
            self.assertIsNone(apk.testzip())

    @unittest.skipUnless(os.environ.get('VERIFY_V1_SOURCE_PARITY') == '1',
                         'optional cleanup comparison; editable source may evolve after v1')
    def test_current_inputs_match_v1_except_unused_metadata(self):
        # Cleanup must not change any packaged gameplay, style, audio or art.
        # Only metadata entries for inactive old poses may be removed.
        embedded_index, sources = embed_canvas_sources(WEB)
        with ZipFile(V1_APK) as apk:
            self.assertEqual((ROOT / 'android/menu-audio.dex').read_bytes(), apk.read('classes.dex'))
            names = {n.removeprefix('assets/') for n in apk.namelist() if n.startswith('assets/')}
            self.assertEqual(names, web_references() - sources)
            for path in sorted(names):
                with self.subTest(path=path):
                    old = apk.read('assets/' + path)
                    new = embedded_index if path == 'index.html' else (WEB / path).read_bytes()
                    if path == 'energy-motion-data.js':
                        parse = lambda data: json.loads(data.decode().split('const energyMeta = ', 1)[1].strip().removesuffix(';'))
                        before, after = parse(old), parse(new)
                        self.assertEqual({k: v for k, v in before.items() if k != 'states'},
                                         {k: v for k, v in after.items() if k != 'states'})
                        self.assertEqual(after['states'], {k: before['states'][k] for k in after['states']})
                    else:
                        self.assertEqual(new, old)

    def test_character_voice_lines_are_not_in_the_sample_bank(self):
        with ZipFile(APK) as apk:
            script = apk.read('assets/sample-bank.js').decode('utf-8')
        bank = json.loads(script.split('const sampleBank=', 1)[1].strip().removesuffix(';'))
        self.assertFalse({'alright', 'gameover', 'gokika', 'goodkika', 'yeah'} & bank.keys())
        self.assertTrue({'bow', 'balloon', 'reload', 'moan'} <= bank.keys())

    def test_energy_character_and_original_title_are_packaged(self):
        states = ('walk-matched', 'matched-idle', 'matched-climb', 'matched-descend',
                  'matched-shoot-up', 'matched-shoot-diagonal', 'matched-turn-front',
                  'matched-turn-back', 'matched-raise-both', 'matched-ladder-mid')
        required = {'assets/energy-player.js', 'assets/energy-lighting.js',
                    'assets/energy-software-worker.js', 'assets/energy-software.js',
                    'assets/beam-geometry.js', 'assets/energy-effects.js', 'assets/energy-motion-data.js',
                    'assets/assets/title-marcos-wave.webp', 'assets/assets/title-marcos-still.webp'}
        textures = {'assets/hero-energy-' + state + suffix + '.webp'
                    for state in states for suffix in ('', '-material', '-flow')}
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            self.assertTrue(required <= names)
            index = apk.read('assets/index.html')
            for path in textures | CRATE_ICON_SOURCES:
                self.assertNotIn('assets/' + path, names, 'embedded image should not be duplicated')
                self.assertIn(base64.b64encode((WEB / path).read_bytes()), index)
            self.assertNotIn('assets/marcos-player.js', names)
            self.assertNotIn('assets/walking-model-data.js', names)
            self.assertFalse(any(name.endswith('.glb.gz') for name in names))


if __name__ == '__main__':
    unittest.main()
