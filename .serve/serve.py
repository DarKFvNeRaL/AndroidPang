"""Serve the built APK for direct download over the preview proxy.

The repo is private, so a GitHub blob link needs the user to be signed in, and
GitHub's release-asset endpoint (uploads.github.com) is not reachable from the
build sandbox. This serves the built, signed APK directly instead, with the
headers Android's downloader and the preview proxy both need.
"""
import http.server, os, socketserver

ROOT = os.path.dirname(os.path.abspath(__file__))
APK = 'PopAttack-test.apk'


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
        self.send_response(200)
        self._cors()
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        body = ('<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">'
                '<title>PopAttack APK</title>'
                '<body style="font:16px system-ui;background:#0d1523;color:#e8f0f8;padding:32px">'
                '<h1 style="font-size:20px">PopAttack APK</h1>'
                '<p><a style="font-size:18px;color:#5cd0ff" href="/' + APK + '" download>'
                'Download ' + APK + '</a></p>'
                '<p style="opacity:.65;font-size:13px">40,262,238 bytes &middot; v2 signed &middot; '
                'sha256 348a469d&hellip;</p></body>').encode()
        # Content-Length is mandatory here: HTTP/1.1 keep-alive otherwise leaves
        # the client waiting for a connection close that never comes.
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _stream(self, body):
        path = os.path.join(ROOT, APK)
        size = os.path.getsize(path)
        self.send_response(200)
        self._cors()
        self.send_header('Content-Type', 'application/vnd.android.package-archive')
        self.send_header('Content-Disposition', 'attachment; filename="' + APK + '"')
        self.send_header('Content-Length', str(size))
        self.send_header('Accept-Ranges', 'none')
        self.end_headers()
        if not body:
            return
        with open(path, 'rb') as fh:
            while True:
                chunk = fh.read(262144)
                if not chunk:
                    break
                self.wfile.write(chunk)

    def do_GET(self):
        path = self.path.split('?')[0]
        if path in ('/', '/index.html'):
            return self._send_index()
        # Accept the download under any of these spellings so a link that worked
        # once keeps working: /PopAttack-test.apk, /apk, /download.
        if path.lstrip('/') in (APK, 'apk', 'download'):
            return self._stream(True)
        self.send_response(404)
        self._cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_HEAD(self):
        if self.path.split('?')[0].lstrip('/') in (APK, 'apk', 'download'):
            return self._stream(False)
        self.send_response(404)
        self._cors()
        self.end_headers()

    def log_message(self, fmt, *a):
        print('%s - %s' % (self.client_address[0], fmt % a), flush=True)


if __name__ == '__main__':
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('0.0.0.0', 8090), Handler) as srv:
        print('serving on 0.0.0.0:8090', flush=True)
        srv.serve_forever()
