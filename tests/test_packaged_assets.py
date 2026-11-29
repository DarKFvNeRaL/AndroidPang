"""Validate a newly built APK's offline resources and selected animated model.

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
from model_assets import MODEL_ARCHIVE, MODEL_SCRIPT, embedded_script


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

    def test_package_matches_referenced_sources_and_embedded_model(self):
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            actual = {name.removeprefix('assets/') for name in names if name.startswith('assets/')}
            # The archive is embedded exactly once in the script for file://.
            self.assertEqual(actual, web_references() - {MODEL_ARCHIVE})
            for path in sorted(actual):
                with self.subTest(path=path):
                    expected = embedded_script(WEB) if path == MODEL_SCRIPT else (WEB / path).read_bytes()
                    self.assertEqual(apk.read('assets/' + path), expected)
            script = apk.read('assets/' + MODEL_SCRIPT)
            encoded = re.search(rb'gzipBase64:"([A-Za-z0-9+/=]+)"', script)
            self.assertIsNotNone(encoded)
            self.assertEqual(base64.b64decode(encoded[1]), (WEB / MODEL_ARCHIVE).read_bytes())
            self.assertNotIn(b'url:', script)
            self.assertIsNone(apk.testzip())

    def test_character_voice_lines_are_not_in_the_sample_bank(self):
        with ZipFile(APK) as apk:
            script = apk.read('assets/sample-bank.js').decode('utf-8')
        bank = json.loads(script.split('const sampleBank=', 1)[1].strip().removesuffix(';'))
        self.assertFalse({'alright', 'gameover', 'gokika', 'goodkika', 'yeah'} & bank.keys())
        self.assertTrue({'bow', 'balloon', 'reload', 'moan'} <= bank.keys())

    def test_animated_player_and_original_title_are_packaged(self):
        forbidden = ('hero-3d', 'walkingmarcostest', 'sculpt-play', 'walking-model', 'walking-skin', 'walking-player')
        required = {'assets/marcos-model.js', 'assets/marcos-player.js', 'assets/marcos-model-data.js',
                    'assets/assets/marcos-animated-idle.webp', 'assets/assets/marcos-animated-right.webp',
                    'assets/assets/marcos-animated-left.webp', 'assets/assets/title-marcos-wave.webp',
                    'assets/assets/title-marcos-still.webp'}
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            self.assertTrue(required <= names)
            for name in names:
                with self.subTest(path=name):
                    self.assertFalse(any(value in name.lower() for value in forbidden))
                    if name.startswith('assets/') and name.endswith(('.js', '.html', '.css')) and name != 'assets/' + MODEL_SCRIPT:
                        data = apk.read(name).lower()
                        for value in forbidden:
                            self.assertNotIn(value.encode(), data)



if __name__ == '__main__':
    unittest.main()
