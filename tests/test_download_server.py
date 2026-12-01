"""Check preview download aliases and metadata against the current artifact."""
import hashlib
import importlib.util
from pathlib import Path
import socketserver
import tempfile
import threading
import unittest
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
        server_module.APK = Path(cls.temp.name) / server_module.APK_NAME
        server_module._metadata_cache = None
        cls.server = socketserver.ThreadingTCPServer(('127.0.0.1', 0), QuietHandler)
        cls.server.daemon_threads = True
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_address[1]}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        cls.temp.cleanup()

    def setUp(self):
        self.content = b'first signed test artifact'
        server_module.APK.write_bytes(self.content)

    def get(self, path, method='GET'):
        return urlopen(Request(self.url + path, method=method), timeout=5)

    def test_aliases_and_head_serve_the_same_current_bytes(self):
        self.assertEqual(server_module.APK_NAME, 'PopAttackV1.apk')
        for path in ['/apk', '/download?x=1', '/PopAttackV1.apk',
                     '/PopAttack-energy-gull-ladder-match-test.apk']:
            with self.get(path) as response:
                self.assertEqual(response.read(), self.content)
                self.assertEqual(response.headers['Content-Length'], str(len(self.content)))
                self.assertEqual(response.headers['Content-Disposition'], 'attachment; filename="PopAttackV1.apk"')
                self.assertEqual(response.headers['Access-Control-Allow-Origin'], '*')
            with self.get(path, 'HEAD') as response:
                self.assertEqual(response.read(), b'')
                self.assertEqual(response.headers['Content-Length'], str(len(self.content)))

    def test_index_updates_when_apk_changes(self):
        def index():
            with self.get('/') as response:
                return response.read().decode()
        first = index()
        self.assertIn('href="/PopAttackV1.apk"', first)
        self.assertIn('Download PopAttackV1.apk', first)
        self.assertIn(hashlib.sha256(self.content).hexdigest()[:16], first)
        self.assertIn(f'{len(self.content):,} bytes', first)
        replacement = b'new artifact with different length'
        server_module.APK.write_bytes(replacement)
        second = index()
        self.assertIn(hashlib.sha256(replacement).hexdigest()[:16], second)
        self.assertIn(f'{len(replacement):,} bytes', second)
        with self.get('/apk') as response:
            self.assertEqual(response.read(), replacement)

    def test_missing_artifact_and_unknown_path_report_errors(self):
        for path in ['/not-a-route', '/PopAttack-test.apk', '/popattack4k.apk', '/PopAttack-no-player.apk', '/PopAttack-walking-model.apk', '/PopAttack-marcos-static.apk']:
            with self.assertRaises(HTTPError) as missing:
                self.get(path)
            self.assertEqual(missing.exception.code, 404)
        server_module.APK.unlink()
        for path in ['/', '/apk']:
            with self.assertRaises(HTTPError) as unavailable:
                self.get(path)
            self.assertEqual(unavailable.exception.code, 503)


if __name__ == '__main__':
    unittest.main()
