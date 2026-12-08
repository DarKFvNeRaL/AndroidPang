"""Find the local files required by the editable offline web game."""
import base64
import json
from html.parser import HTMLParser
from pathlib import Path
import re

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
    'assets/fuse-bomb.svg', 'assets/time-aura-orange.webp', 'assets/twin-harpoons.svg',
    'assets/speed-aura-red.webp', 'assets/aura.webp', 'assets/green-aura.webp',
})


TEXTURE_SCRIPTS = {'full': 'energy-textures-full.js', 'low': 'energy-textures-low.js'}


def embed_canvas_sources(web: Path, references: list[str] | None = None) -> tuple[bytes, set[str], dict[str, bytes]]:
    """Make canvas sources origin-clean for a restricted file:// WebView.

    A Canvas2D draw from a separate file:// image can taint the canvas, so
    WebGL uploads and createImageBitmap snapshots can be rejected. Data URLs
    are origin-clean without changing native file or network permissions.

    * Crate icons (small) are inlined into index.html as before.
    * The hero textures are NOT inlined into index.html any more (21 MB of
      attributes delayed the first paint). They go into two scripts, one per
      graphics variant, that map each data-src path to its data URL;
      energy-player.js loads the needed one after the title is shown.

    Returns (index.html bytes, sources whose separate APK copy is omitted,
    extra files to package {name: bytes}).
    """
    web = web.resolve()
    references = references if references is not None else referenced_files(web)
    textures = {p for p in references if p.startswith('assets/hero-energy-') and p.endswith('.webp')}
    icons = CRATE_ICON_SOURCES.intersection(references)
    html = (web / 'index.html').read_text(encoding='utf-8')
    css = (web / 'style.css').read_text(encoding='utf-8')
    scripts = {variant: [] for variant in TEXTURE_SCRIPTS}
    for path in sorted(textures | icons):
        full = (web / path).resolve()
        if not full.is_relative_to(web) or not full.is_file():
            raise ValueError(f'Missing or unsafe canvas source: {path}')
        attr = 'data-src' if path in textures else 'src'
        old = f'{attr}="{path}"'
        # All uses must be known before omitting the independent APK asset.
        if html.count(path) != 1 or html.count(old) != 1 or path in css:
            raise ValueError(f'Expected one HTML canvas source reference: {path}')
        mime = 'image/svg+xml' if full.suffix == '.svg' else 'image/webp'
        uri = f'data:{mime};base64,' + base64.b64encode(full.read_bytes()).decode('ascii')
        if path in textures:
            variant = 'low' if '-low' in Path(path).stem.split('hero-energy-', 1)[1] else 'full'
            scripts[variant].append(f'T[{json.dumps(path)}]="{uri}";')
        else:
            html = html.replace(old, f'{attr}="{uri}"', 1)
    extra = {}
    files = {}
    for variant, lines in scripts.items():
        if lines:
            name = TEXTURE_SCRIPTS[variant]
            files[variant] = name
            extra[name] = ('(function(T){' + '\n'.join(lines) + '})(window.ENERGY_TEXTURES=window.ENERGY_TEXTURES||{});\n').encode('ascii')
    if files:
        marker = '<script src="energy-player.js"></script>'
        if html.count(marker) != 1:
            raise ValueError('energy-player.js script tag not found exactly once')
        html = html.replace(marker, f'<script>window.ENERGY_TEXTURE_FILES={json.dumps(files)}</script>' + marker, 1)
    return html.encode('utf-8'), textures | icons, extra
