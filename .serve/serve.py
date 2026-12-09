"""Serve the signed APKs and browser ZIPs present in build/ for direct download.

Usage: python3 .serve/serve.py [port] [directory]   (defaults: 8090, build/)
Only .apk/.zip files that exist in the directory are listed and served.
"""
import functools
import http.server
from io import BytesIO
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {'.apk': 'application/vnd.android.package-archive', '.zip': 'application/zip'}

    def send_head(self):
        name = self.path.split('?')[0].lstrip('/')
        if name and ('/' in name or not name.endswith(('.apk', '.zip'))):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        if self.path.split('?')[0].endswith(('.apk', '.zip')):
            name = self.path.split('?')[0].lstrip('/')
            self.send_header('Content-Disposition', f'attachment; filename="{name}"')
        super().end_headers()

    def list_directory(self, path):
        names = sorted(p.name for p in Path(path).iterdir()
                       if p.is_file() and p.suffix in ('.apk', '.zip'))
        body = ('<!doctype html><title>PopAttack downloads</title><ul>' +
                ''.join(f'<li><a href="/{n}" download>{n}</a></li>' for n in names) +
                '</ul>').encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        return BytesIO(body)


def make_handler(directory):
    return functools.partial(Handler, directory=str(directory))


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8090
    directory = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / 'build'
    with http.server.ThreadingHTTPServer(('0.0.0.0', port), make_handler(directory)) as srv:
        print(f'serving {directory} on 0.0.0.0:{port}', flush=True)
        srv.serve_forever()
