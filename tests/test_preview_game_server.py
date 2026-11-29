"""Check the static game's preview response and cross-origin preflight."""
import importlib.util
from pathlib import Path
import threading
import unittest
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('game_preview', ROOT / 'tools/preview_game.py')
preview = importlib.util.module_from_spec(spec)
spec.loader.exec_module(preview)


class QuietHandler(preview.GamePreviewHandler):
    def log_message(self, *_):
        pass


class PreviewServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = preview.ThreadingHTTPServer(('127.0.0.1', 0), QuietHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_address[1]}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def test_game_and_cross_origin_preflight(self):
        with urlopen(self.url + '/', timeout=5) as response:
            self.assertEqual(response.read(), (ROOT / 'web/index.html').read_bytes())
            self.assertEqual(response.headers['Access-Control-Allow-Origin'], '*')
            self.assertEqual(response.headers['Cache-Control'], 'no-store')
        request = Request(self.url + '/', method='OPTIONS', headers={
            'Origin': 'https://arena.ai',
            'Access-Control-Request-Method': 'GET',
            'Access-Control-Request-Headers': 'e2b-traffic-access-token',
        })
        with urlopen(request, timeout=5) as response:
            self.assertEqual(response.status, 204)
            self.assertEqual(response.headers['Access-Control-Allow-Origin'], '*')
            self.assertIn('e2b-traffic-access-token', response.headers['Access-Control-Allow-Headers'])
            self.assertEqual(response.read(), b'')


if __name__ == '__main__':
    unittest.main()
