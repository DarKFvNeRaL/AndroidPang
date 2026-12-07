"""Check preview download aliases and metadata against the current artifacts."""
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
        server_module.PREVIOUS_APK = Path(cls.temp.name) / server_module.PREVIOUS_NAME
        server_module.TEST_APK = Path(cls.temp.name) / server_module.TEST_NAME
        server_module._metadata_cache = {}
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
        self.content = b'immutable version one artifact'
        self.previous_content = b'immutable previous test artifact'
        self.test_content = b'current separately named test artifact'
        server_module.APK.write_bytes(self.content)
        server_module.PREVIOUS_APK.write_bytes(self.previous_content)
        server_module.TEST_APK.write_bytes(self.test_content)

    def get(self, path, method='GET'):
        return urlopen(Request(self.url + path, method=method), timeout=5)

    def test_aliases_and_head_serve_the_same_current_bytes(self):
        self.assertEqual(server_module.APK_NAME, 'PopAttackV2NewModels.apk')
        cases = [('/apk', self.content, server_module.APK_NAME),
                 ('/download?x=1', self.content, server_module.APK_NAME),
                 ('/PopAttackV2NewModels.apk', self.content, server_module.APK_NAME),
                 ('/PopAttack-energy-gull-ladder-match-test.apk', self.content, server_module.APK_NAME),
                 ('/' + server_module.PREVIOUS_NAME, self.previous_content, server_module.PREVIOUS_NAME),
                 ('/' + server_module.TEST_NAME, self.test_content, server_module.TEST_NAME),
                 ('/test-apk', self.test_content, server_module.TEST_NAME)]
        for path, content, name in cases:
            with self.get(path) as response:
                self.assertEqual(response.read(), content)
                self.assertEqual(response.headers['Content-Length'], str(len(content)))
                self.assertEqual(response.headers['Content-Disposition'],
                                 'attachment; filename="' + name + '"')
                self.assertEqual(response.headers['Access-Control-Allow-Origin'], '*')
            with self.get(path, 'HEAD') as response:
                self.assertEqual(response.read(), b'')
                self.assertEqual(response.headers['Content-Length'], str(len(content)))

    def test_index_updates_when_apk_changes(self):
        def index():
            with self.get('/') as response:
                return response.read().decode()
        first = index()
        self.assertIn('href="/PopAttackV2NewModels.apk"', first)
        self.assertIn('Download PopAttackV2NewModels.apk', first)
        self.assertIn('href="/' + server_module.TEST_NAME + '"', first)
        self.assertIn(hashlib.sha256(self.content).hexdigest()[:16], first)
        self.assertIn(hashlib.sha256(self.test_content).hexdigest()[:16], first)
        self.assertIn(f'{len(self.content):,} bytes', first)
        replacement = b'new test artifact with different length'
        server_module.TEST_APK.write_bytes(replacement)
        second = index()
        self.assertIn(hashlib.sha256(replacement).hexdigest()[:16], second)
        self.assertIn(f'{len(replacement):,} bytes', second)
        with self.get('/test-apk') as response:
            self.assertEqual(response.read(), replacement)
        with self.get('/apk') as response:
            self.assertEqual(response.read(), self.content)

    def test_missing_artifact_and_unknown_path_report_errors(self):
        for path in ['/not-a-route', '/PopAttack-test.apk', '/popattack4k.apk',
                     '/PopAttack-no-player.apk', '/PopAttack-walking-model.apk',
                     '/PopAttack-marcos-static.apk']:
            with self.assertRaises(HTTPError) as missing:
                self.get(path)
            self.assertEqual(missing.exception.code, 404)
        server_module.TEST_APK.unlink()
        with self.get('/') as response:
            self.assertIn('PopAttackV2NewModels.apk', response.read().decode())
        with self.assertRaises(HTTPError) as unavailable:
            self.get('/test-apk')
        self.assertEqual(unavailable.exception.code, 503)
        server_module.PREVIOUS_APK.unlink()
        server_module.APK.unlink()
        for path in ['/', '/apk']:
            with self.assertRaises(HTTPError) as gone:
                self.get(path)
            self.assertEqual(gone.exception.code, 503)


if __name__ == '__main__':
    unittest.main()
