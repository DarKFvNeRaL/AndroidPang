"""Validate a newly built APK's offline resources and selected 2D character.

Run after tools/package.py. Set APK_UNDER_TEST to test a signed APK instead.
The preserved root APKs are deliberately not the default test subject.
"""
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
from model_assets import MODEL_ARCHIVE, MODEL_SCRIPT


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
    if MODEL_SCRIPT in parser.paths:
        parser.paths.add(MODEL_ARCHIVE)
    return parser.paths


class PackagedAssetsTest(unittest.TestCase):
    def test_referenced_files_exist(self):
        missing = sorted(path for path in web_references() if not (WEB / path).is_file())
        self.assertEqual(missing, [])

    def test_package_matches_referenced_sources(self):
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            actual = {name.removeprefix('assets/') for name in names if name.startswith('assets/')}
            self.assertEqual(actual, web_references())
            for path in sorted(actual):
                with self.subTest(path=path):
                    self.assertEqual(apk.read('assets/' + path), (WEB / path).read_bytes())
            self.assertIsNone(apk.testzip())

    def test_character_voice_lines_are_not_in_the_sample_bank(self):
        with ZipFile(APK) as apk:
            script = apk.read('assets/sample-bank.js').decode('utf-8')
        bank = json.loads(script.split('const sampleBank=', 1)[1].strip().removesuffix(';'))
        self.assertFalse({'alright', 'gameover', 'gokika', 'goodkika', 'yeah'} & bank.keys())
        self.assertTrue({'bow', 'balloon', 'reload', 'moan'} <= bank.keys())

    def test_2d_character_and_original_title_are_packaged(self):
        poses = ('upper', 'upper-blink', 'idle-legs', 'climb')
        poses += tuple(f'gait-{n:03}' for n in range(10, 101, 10))
        required = {'assets/marcos-player.js', 'assets/marcos-motion-data.js',
                    'assets/assets/title-marcos-wave.webp', 'assets/assets/title-marcos-still.webp',
                    'assets/assets/hero-2d-shoot-idle.webp', 'assets/assets/hero-2d-clear.webp',
                    'assets/assets/mocap-license.txt'}
        required.update('assets/assets/hero-motion-' + pose + '.webp' for pose in poses)
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            self.assertTrue(required <= names)
            self.assertNotIn('assets/' + MODEL_SCRIPT, names)
            self.assertNotIn('assets/assets/hero-2d-walk.webp', names)
            self.assertFalse(any(name.endswith('.glb.gz') for name in names))


if __name__ == '__main__':
    unittest.main()
