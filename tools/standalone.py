"""Export a single offline HTML file; no sandbox or web server required."""
import base64
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
web = root / 'web'
html = (web / 'index.html').read_text()
css = (web / 'style.css').read_text()


def inline_url(match):
    file = web / match[1]
    mime = {'.ttf': 'font/ttf', '.webp': 'image/webp'}[file.suffix]
    encoded = base64.b64encode(file.read_bytes()).decode('ascii')
    return f'url(data:{mime};base64,{encoded})'


css = re.sub(r'url\((assets/[^)]+)\)', inline_url, css)
html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')
html = re.sub(r'<script src="([\w.-]+\.js)"></script>',
              lambda m: '<script>' + (web / m[1]).read_text() + '</script>', html)
licenses = '\n'.join(p.read_text() for p in sorted((web / 'assets').glob('*-license.txt')))
html = html.replace('</head>', f'<script type="text/plain" id="font-licenses">{licenses}</script></head>')
(root / 'Pop-Panic.html').write_text(html)
