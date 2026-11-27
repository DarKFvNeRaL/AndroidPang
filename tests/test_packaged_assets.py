"""Validate a newly built APK's offline resources and absence of old assets.

Run after tools/package.py. Set APK_UNDER_TEST to test a signed APK instead.
The preserved root APKs are deliberately not the default test subject.
"""
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
APK = Path(os.environ.get('APK_UNDER_TEST', ROOT / 'build/PopAttack-unsigned.apk'))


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

    def test_package_matches_referenced_sources_only(self):
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            actual = {name.removeprefix('assets/') for name in names if name.startswith('assets/')}
            self.assertEqual(actual, web_references())
            for path in sorted(web_references()):
                with self.subTest(path=path):
                    self.assertEqual(apk.read('assets/' + path), (WEB / path).read_bytes())
            self.assertIsNone(apk.testzip())

    def test_character_voice_lines_are_not_in_the_sample_bank(self):
        with ZipFile(APK) as apk:
            script = apk.read('assets/sample-bank.js').decode('utf-8')
        bank = json.loads(script.split('const sampleBank=', 1)[1].strip().removesuffix(';'))
        self.assertFalse({'alright', 'gameover', 'gokika', 'goodkika', 'yeah'} & bank.keys())
        self.assertTrue({'bow', 'balloon', 'reload', 'moan'} <= bank.keys())

    def test_no_character_model_renderers_or_atlases_in_new_package(self):
        forbidden_paths = ('marco', 'hero-3d', 'sculpt-play', 'gltfloader', 'three.min', 'fflate')
        forbidden_code = (b'marcos3d', b'hero-3d', b'title-marcos',
                          b'walkingmarcostest', b'sculpt-play', b'drawplayershadow')
        with ZipFile(APK) as apk:
            for name in apk.namelist():
                lower = name.lower()
                with self.subTest(path=name):
                    self.assertFalse(any(value in lower for value in forbidden_paths))
                    self.assertFalse(lower.endswith(('.glb', '.gltf')))
                    if lower.startswith('assets/') and lower.endswith(('.js', '.html', '.css')):
                        data = apk.read(name).lower()
                        for value in forbidden_code:
                            self.assertNotIn(value, data)


if __name__ == '__main__':
    unittest.main()
