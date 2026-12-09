"""The download server lists and serves only the .apk/.zip files that exist."""
import importlib.util
from pathlib import Path
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('download_server', ROOT / '.serve/serve.py')
server_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server_module)


class QuietHandler(server_module.Handler):
    def log_message(self, *args):
        pass


class DownloadServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.dir = Path(cls.temp.name)
        handler = lambda *a, **k: QuietHandler(*a, directory=str(cls.dir), **k)
        cls.server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_address[1]}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        cls.temp.cleanup()

    def get(self, path, method='GET'):
        return urlopen(Request(self.url + path, method=method), timeout=5)

    def test_present_artifacts_are_listed_and_served(self):
        apk = b'signed apk bytes'
        (self.dir / 'PopAttackV4-tweak2.apk').write_bytes(apk)
        (self.dir / 'PopAttack-browser.zip').write_bytes(b'zip')
        (self.dir / 'notes.txt').write_text('not served')
        with self.get('/') as response:
            index = response.read().decode()
        self.assertIn('href="/PopAttackV4-tweak2.apk"', index)
        self.assertIn('href="/PopAttack-browser.zip"', index)
        self.assertNotIn('notes.txt', index)
        with self.get('/PopAttackV4-tweak2.apk?x=1') as response:
            self.assertEqual(response.read(), apk)
            self.assertEqual(response.headers['Content-Type'], 'application/vnd.android.package-archive')
            self.assertEqual(response.headers['Content-Disposition'],
                             'attachment; filename="PopAttackV4-tweak2.apk"')
        with self.get('/PopAttackV4-tweak2.apk', 'HEAD') as response:
            self.assertEqual(response.read(), b'')
            self.assertEqual(response.headers['Content-Length'], str(len(apk)))

    def test_missing_other_and_escaping_paths_are_404(self):
        (self.dir / 'notes.txt').write_text('not served')
        for path in ('/absent.apk', '/notes.txt', '/apk', '/../serve.py', '/sub/x.apk'):
            with self.subTest(path=path), self.assertRaises(HTTPError) as missing:
                self.get(path)
            self.assertEqual(missing.exception.code, 404)


if __name__ == '__main__':
    unittest.main()
