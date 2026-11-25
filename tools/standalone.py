"""Export a single offline HTML file; no sandbox or web server required."""
import base64
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
web = root / 'web'
html = (web / 'index.html').read_text()
css = (web / 'style.css').read_text()


def data_uri(name):
    file = web / name
    mime = {'.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg'}[file.suffix]
    encoded = base64.b64encode(file.read_bytes()).decode('ascii')
    return f'data:{mime};base64,{encoded}'


css = re.sub(r'url\((assets/[^)]+)\)', lambda m: f'url({data_uri(m[1])})', css)
html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')
html = re.sub(r'<script src="((?:assets/)?[\w.-]+\.js)"></script>',
              lambda m: '<script>' + (web / m[1]).read_text() + '</script>', html)
html = re.sub(r'src="(assets/[^"]+)"', lambda m: f'src="{data_uri(m[1])}"', html)
licenses = '\n'.join(p.read_text() for p in sorted((web / 'assets').glob('*-license.txt')))
html = html.replace('</head>', f'<script type="text/plain" id="font-licenses">{licenses}</script></head>')
# write_bytes (not write_text): on Windows text mode would translate LF to CRLF
# and the standalone file would no longer be byte-identical to the ZIP entry.
(root / 'PopAttack.html').write_bytes(html.encode())

with ZipFile(root / 'PopAttack-browser.zip', 'w') as out:
    out.writestr(ZipInfo('PopAttack.html'), html.encode(), compress_type=ZIP_DEFLATED)
