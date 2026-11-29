"""Bundle the review viewer and its locally generated assets into one HTML file."""
import base64
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SRC, ASSETS = HERE / 'preview-src', HERE / 'preview-assets'
OUTPUT = HERE / 'PopAttack-motion-preview.html'


def b64(path):
    return base64.b64encode(path.read_bytes()).decode('ascii')


def image(path):
    return 'data:image/webp;base64,' + b64(path)


def main():
    metadata = json.loads((ASSETS / 'metadata.json').read_text(encoding='utf-8'))
    images = {'harbor': image(ROOT / 'web/assets/harbor-01.webp'),
              'upper': image(ASSETS / 'upper.webp'),
              'upperBlink': image(ASSETS / 'upper-blink.webp'),
              'idleLegs': image(ASSETS / 'idle-legs.webp'),
              'climb': image(ASSETS / 'climb.webp')}
    for i, gait in enumerate(metadata['gaits']):
        images[f'gait{i}'] = image(ASSETS / gait['file'])
    css = (SRC / 'style.css').read_text(encoding='utf-8')
    css = css.replace('__FONT_SPACE__', b64(ROOT / 'web/assets/space.ttf'))
    css = css.replace('__FONT_MONO__', b64(ROOT / 'web/assets/mono.ttf'))
    template = (SRC / 'template.html').read_text(encoding='utf-8')
    app = (SRC / 'app.js').read_text(encoding='utf-8')
    payload = json.dumps({'metadata': metadata, 'images': images}, separators=(',', ':'))
    # Scripts/data are all embedded, so the preview also works at file:// offline.
    result = (template.replace('__PREVIEW_CSS__', css)
              .replace('__ASSETS_JSON__', payload)
              .replace('__PREVIEW_JS__', app))
    OUTPUT.write_text(result, encoding='utf-8')
    print(f'{OUTPUT}: {OUTPUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
