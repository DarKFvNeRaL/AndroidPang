"""Export an offline HTML file and browser ZIP without touching the backups."""
import argparse
import base64
import re
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from web_assets import referenced_files
from model_assets import MODEL_SCRIPT, embedded_payload

root = Path(__file__).resolve().parents[1]
web = root / 'web'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output-dir', type=Path, default=root / 'build/browser',
                    help='directory for generated HTML and ZIP (default: build/browser)')
output = parser.parse_args().output_dir
html_path = output / 'PopAttack.html'
zip_path = output / 'PopAttack-browser.zip'
if zip_path.resolve() == (root / 'PopAttack-browser.zip').resolve():
    parser.error('the root browser ZIP is a preserved backup; choose another output directory')
referenced_files(web)  # Validate all offline resources before writing anything.
output.mkdir(parents=True, exist_ok=True)
html = (web / 'index.html').read_text(encoding='utf-8')
css = (web / 'style.css').read_text(encoding='utf-8')


def data_uri(name):
    file = web / name
    mime = {'.ttf': 'font/ttf', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg'}[file.suffix]
    encoded = base64.b64encode(file.read_bytes()).decode('ascii')
    return f'data:{mime};base64,{encoded}'


css = re.sub(r'url\((assets/[^)]+)\)', lambda m: f'url({data_uri(m[1])})', css)
html = html.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')


def inline_script(match):
    script = (web / match[1]).read_text(encoding='utf-8')
    return '<script>' + script + '</script>'


# The APK loads its embedded model script only when Normal graphics is needed.
# A single-file export cannot lazy-load a separate script, so store its payload
# as inert text and let the same loader read it only when gameplay requests it.
model_tag = f'<script id="marcos-model-data" data-src="{MODEL_SCRIPT}"></script>'
if html.count(model_tag) > 1:
    raise ValueError('Expected at most one lazy animated-model descriptor')
if model_tag in html:
    size, encoded = embedded_payload(web)
    html = html.replace(model_tag, f'<script id="marcos-model-data" type="text/plain" '
                        f'data-bytes="{size}">{encoded.decode("ascii")}</script>')
html = re.sub(r'<script src="((?:assets/)?[\w.-]+\.js)"></script>', inline_script, html)
html = re.sub(r'src="(assets/[^\"]+)"', lambda m: f'src="{data_uri(m[1])}"', html)
licenses = '\n'.join(p.read_text(encoding='utf-8') for p in sorted((web / 'assets').glob('*-license.txt')))
html = html.replace('</head>', f'<script type="text/plain" id="font-licenses">{licenses}</script></head>')
# Avoid platform newline translation so HTML and the ZIP entry are identical.
content = html.encode('utf-8')
html_path.write_bytes(content)
with ZipFile(zip_path, 'w') as out:
    out.writestr(ZipInfo('PopAttack.html'), content, compress_type=ZIP_DEFLATED)
print(html_path)
print(zip_path)
