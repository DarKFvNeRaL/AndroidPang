"""Find the local files required by the editable offline web game."""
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
