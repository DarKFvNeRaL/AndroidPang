"""Serve the current signed APK for direct download over the preview proxy.

The private GitHub link requires a sign-in. Keep the preview's existing URLs,
and serve the immutable version 1 artifact without modifying it.
"""
import hashlib
import http.server
from pathlib import Path
import socketserver
import threading

ROOT = Path(__file__).resolve().parent.parent
APK_NAME = 'PopAttackV1.apk'
# Preserve the old preview download URL without retaining a second APK file.
DOWNLOAD_NAMES = (APK_NAME, 'PopAttack-energy-gull-ladder-match-test.apk', 'apk', 'download')
APK = ROOT / APK_NAME
_metadata_lock = threading.Lock()
_metadata_cache = None


def metadata():
    """Return size and digest of the current artifact, cached until it changes."""
    global _metadata_cache
    with _metadata_lock:
        stat = APK.stat()
        identity = (stat.st_ino, stat.st_size, stat.st_mtime_ns)
        if _metadata_cache is None or _metadata_cache[0] != identity:
            digest = hashlib.sha256()
            with APK.open('rb') as fh:
                for chunk in iter(lambda: fh.read(1024 * 1024), b''):
                    digest.update(chunk)
            _metadata_cache = (identity, stat.st_size, digest.hexdigest())
        return _metadata_cache[1:]


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def _send_index(self):
        try:
            size, digest = metadata()
        except OSError:
            return self.send_error(503, 'Current APK is not available')
        body = ('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">'
                '<title>PopAttack APK</title>'
                '<body style="font:16px system-ui;background:#0d1523;color:#e8f0f8;padding:32px">'
                '<h1 style="font-size:20px">PopAttack APK</h1>'
                '<p><a style="font-size:18px;color:#5cd0ff" href="/' + APK_NAME + '" download>'
                'Download ' + APK_NAME + '</a></p>'
                f'<p style="opacity:.65;font-size:13px">{size:,} bytes &middot; v2 signed &middot; '
                f'sha256 {digest[:16]}&hellip;</p></body>').encode()
        self.send_response(200)
        self._cors()
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _stream(self, body):
        try:
            fh = APK.open('rb')
        except OSError:
            return self.send_error(503, 'Current APK is not available')
        with fh:
            # Stat the open file, not the path: a replaced APK must not change
            # this response's Content-Length halfway through a download.
            size = fh.seek(0, 2)
            fh.seek(0)
            self.send_response(200)
            self._cors()
            self.send_header('Content-Type', 'application/vnd.android.package-archive')
            self.send_header('Content-Disposition', 'attachment; filename="' + APK_NAME + '"')
            self.send_header('Content-Length', str(size))
            self.send_header('Accept-Ranges', 'none')
            self.end_headers()
            if body:
                for chunk in iter(lambda: fh.read(262144), b''):
                    self.wfile.write(chunk)

    def _not_found(self):
        self.send_response(404)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        path = self.path.split('?')[0]
        if path in ('/', '/index.html'):
            return self._send_index()
        # Old and generic URLs serve the same APK under its current filename.
        if path.lstrip('/') in DOWNLOAD_NAMES:
            return self._stream(True)
        self._not_found()

    def do_HEAD(self):
        if self.path.split('?')[0].lstrip('/') in DOWNLOAD_NAMES:
            return self._stream(False)
        self._not_found()

    def log_message(self, fmt, *a):
        print('%s - %s' % (self.client_address[0], fmt % a), flush=True)


if __name__ == '__main__':
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('0.0.0.0', 8090), Handler) as srv:
        print('serving on 0.0.0.0:8090', flush=True)
        srv.serve_forever()
