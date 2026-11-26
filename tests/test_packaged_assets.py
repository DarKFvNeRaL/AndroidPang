"""Verify every referenced web resource and license exists in a built APK.

Run after packaging; optionally set APK_UNDER_TEST to a signed or unsigned APK.
Dynamic image/audio paths are declared as data-src in the page and checked too.
"""
from html.parser import HTMLParser
import os
from pathlib import Path
import re
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
APK = Path(os.environ.get('APK_UNDER_TEST', ROOT / 'PopAttack-test.apk'))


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
    parser.feed((WEB / 'index.html').read_text())
    for url in re.findall(r'url\(([^)]+)\)', (WEB / 'style.css').read_text()):
        url = url.strip(' \"\'')
        if url.startswith('assets/'):
            parser.paths.add(url)
    parser.paths.add('index.html')
    parser.paths.update(p.relative_to(WEB).as_posix() for p in (WEB / 'assets').glob('*-license.txt'))
    return parser.paths


class PackagedAssetsTest(unittest.TestCase):
    def test_referenced_files_exist(self):
        missing = sorted(path for path in web_references() if not (WEB / path).is_file())
        self.assertEqual(missing, [])

    def test_package_matches_referenced_sources_and_licenses(self):
        with ZipFile(APK) as apk:
            names = set(apk.namelist())
            for path in sorted(web_references()):
                packaged = 'assets/' + path
                with self.subTest(path=path):
                    self.assertIn(packaged, names)
                    # Offline builds replace this one source loader with the
                    # losslessly embedded original; test_marcos_build checks it.
                    if path != 'marcos3d-data.js':
                        self.assertEqual(apk.read(packaged), (WEB / path).read_bytes())
            self.assertIn('assets/assets/threejs-license.txt', names)


if __name__ == '__main__':
    unittest.main()
