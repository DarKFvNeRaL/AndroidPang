"""Find the local files required by the editable offline web game."""
import base64
from html.parser import HTMLParser
from pathlib import Path
import re

from model_assets import MODEL_ARCHIVE, MODEL_SCRIPT


class _References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if (name in ('src', 'data-src', 'href') and value and
                    not value.startswith(('#', 'data:', 'http:', 'https:', 'mailto:'))):
                self.paths.add(value)


def referenced_files(web: Path) -> list[str]:
    """Include only files referenced by the page/style plus their licenses.

    In particular, unreferenced stale assets in a local checkout cannot be
    silently bundled into a new APK. All data-src resources are included for
    offline loading, even if they are lazy-loaded by JavaScript.
    """
    web = web.resolve()
    parser = _References()
    parser.feed((web / 'index.html').read_text(encoding='utf-8'))
    css = (web / 'style.css').read_text(encoding='utf-8')
    for match in re.findall(r'url\(([^)]+)\)', css):
        path = match.strip(' "\'')
        if path.startswith('assets/'):
            parser.paths.add(path)
    parser.paths.update(('index.html', 'style.css'))
    # The small descriptor fetches this model in an HTTP source preview. APK
    # and standalone exporters instead embed the same bytes in that script.
    if MODEL_SCRIPT in parser.paths:
        parser.paths.add(MODEL_ARCHIVE)
    parser.paths.update(p.relative_to(web).as_posix()
                        for p in (web / 'assets').glob('*-license.txt'))
    for path in parser.paths:
        full = (web / path).resolve()
        if not full.is_relative_to(web) or not full.is_file():
            raise ValueError(f'Missing or unsafe web resource: {path}')
    return sorted(parser.paths)


# The crate renderer snapshots these exact icons into immutable pickup tiles.
# Embedding preserves origin-clean canvases under a restricted file:// origin.
CRATE_ICON_SOURCES = frozenset({
    'assets/fuse-bomb.svg', 'assets/harbor-clock.svg', 'assets/twin-harpoons.svg',
    'assets/speed-aura-red.webp', 'assets/aura.webp', 'assets/green-aura.webp',
})


def embed_canvas_sources(web: Path, references: list[str] | None = None) -> tuple[bytes, set[str]]:
    """Inline sprite maps and crate icons for a restricted file:// WebView.

    A Canvas2D draw from a separate file:// image can taint the canvas, so
    WebGL uploads and createImageBitmap snapshots can be rejected. Data URLs
    are origin-clean without changing native file or network permissions. Omit
    their separate APK copies but retain the source files for HTTP/standalone.
    """
    web = web.resolve()
    references = references if references is not None else referenced_files(web)
    textures = {p for p in references if p.startswith('assets/hero-energy-') and p.endswith('.webp')}
    icons = CRATE_ICON_SOURCES.intersection(references)
    html = (web / 'index.html').read_text(encoding='utf-8')
    css = (web / 'style.css').read_text(encoding='utf-8')
    for path in sorted(textures | icons):
        full = (web / path).resolve()
        if not full.is_relative_to(web) or not full.is_file():
            raise ValueError(f'Missing or unsafe canvas source: {path}')
        attr = 'data-src' if path in textures else 'src'
        old = f'{attr}="{path}"'
        # All uses must be replaced before omitting the independent APK asset.
        if html.count(path) != 1 or html.count(old) != 1 or path in css:
            raise ValueError(f'Expected one HTML canvas source reference: {path}')
        mime = 'image/svg+xml' if full.suffix == '.svg' else 'image/webp'
        encoded = base64.b64encode(full.read_bytes()).decode('ascii')
        html = html.replace(old, f'{attr}="data:{mime};base64,{encoded}"', 1)
    return html.encode('utf-8'), textures | icons
