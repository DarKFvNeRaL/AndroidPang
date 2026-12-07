"""Serve the current signed APKs for direct download over the preview proxy.

The private GitHub link requires a sign-in. Keep the preview's existing URLs,
serve the immutable version 1 artifact without modifying it, and offer the
current separately named test build beside it.
"""
import hashlib
import http.server
from pathlib import Path
import socketserver
import threading

ROOT = Path(__file__).resolve().parent.parent
APK_NAME = 'PopAttackV2NewModels.apk'
PREVIOUS_NAME = 'PopAttack-diagshot-test.apk'
TEST_NAME = 'PopAttack-ladder-kite-test.apk'
# Preserve the old preview download URLs without retaining a second v1 file.
# Each named test build keeps serving its own immutable bytes; the generic
# test-apk alias always points at the current test build.
ALIASES = {
    APK_NAME: APK_NAME,
    'PopAttack-energy-gull-ladder-match-test.apk': APK_NAME,
    'apk': APK_NAME,
    'download': APK_NAME,
    PREVIOUS_NAME: PREVIOUS_NAME,
    'PopAttack-leadarm-test.apk': 'PopAttack-leadarm-test.apk',
    'PopAttack-beam-overhaul-test.apk': 'PopAttack-beam-overhaul-test.apk',
    'PopAttack-fullhd-perf-test.apk': 'PopAttack-fullhd-perf-test.apk',
    'PopAttack-hd720-horizontal-test.apk': 'PopAttack-hd720-horizontal-test.apk',
    'PopAttack-aimfall-test.apk': 'PopAttack-aimfall-test.apk',
    'PopAttack-vertical-test.apk': 'PopAttack-vertical-test.apk',
    TEST_NAME: TEST_NAME,
    'test-apk': TEST_NAME,
}
APK = ROOT / APK_NAME
PREVIOUS_APK = ROOT / PREVIOUS_NAME
TEST_APK = ROOT / TEST_NAME
_metadata_lock = threading.Lock()
_metadata_cache = {}


def artifact_path(name):
    if name == TEST_NAME:
        return TEST_APK
    if name == APK_NAME:
        return APK
    if name == PREVIOUS_NAME:
        return PREVIOUS_APK
    return ROOT / name


def metadata(name):
    """Return size and digest of one artifact, cached until the file changes."""
    with _metadata_lock:
        stat = artifact_path(name).stat()
        identity = (stat.st_ino, stat.st_size, stat.st_mtime_ns)
        cached = _metadata_cache.get(name)
        if cached is None or cached[0] != identity:
            digest = hashlib.sha256()
            with artifact_path(name).open('rb') as fh:
                for chunk in iter(lambda: fh.read(1024 * 1024), b''):
                    digest.update(chunk)
            _metadata_cache[name] = (identity, stat.st_size, digest.hexdigest())
        return _metadata_cache[name][1:]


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
        rows = []
        for title, name in (('Current test build', TEST_NAME),
                            ('Previous test build', PREVIOUS_NAME),
                            ('Version 1', APK_NAME)):
            try:
                size, digest = metadata(name)
            except OSError:
                continue
            rows.append(f'<h2 style="font-size:16px;margin:24px 0 0">{title}</h2>'
                        f'<p><a style="font-size:18px;color:#5cd0ff" href="/{name}" download>'
                        f'Download {name}</a></p>'
                        f'<p style="opacity:.65;font-size:13px">{size:,} bytes &middot; v2 signed '
                        f'&middot; sha256 {digest[:16]}&hellip;</p>')
        if not rows:
            return self.send_error(503, 'Current APK is not available')
        body = ('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">'
                '<title>PopAttack APK</title>'
                '<body style="font:16px system-ui;background:#0d1523;color:#e8f0f8;padding:32px">'
                '<h1 style="font-size:20px">PopAttack APK</h1>' + ''.join(rows) + '</body>').encode()
        self.send_response(200)
        self._cors()
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _stream(self, name, body):
        try:
            fh = artifact_path(name).open('rb')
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
            self.send_header('Content-Disposition', 'attachment; filename="' + name + '"')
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
        # Old and generic URLs serve the same v1 APK under its current
        # filename; the test build has its own name and alias.
        name = ALIASES.get(path.lstrip('/'))
        if name:
            return self._stream(name, True)
        self._not_found()

    def do_HEAD(self):
        name = ALIASES.get(self.path.split('?')[0].lstrip('/'))
        if name:
            return self._stream(name, False)
        self._not_found()

    def log_message(self, fmt, *a):
        print('%s - %s' % (self.client_address[0], fmt % a), flush=True)


if __name__ == '__main__':
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('0.0.0.0', 8090), Handler) as srv:
        print('serving on 0.0.0.0:8090', flush=True)
        srv.serve_forever()
