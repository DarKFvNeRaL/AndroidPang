"""Rebuild the current red speed-pickup icon from the blue aura (Pillow/NumPy)."""
import argparse
import io
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'web/assets/speed-aura-red.webp'


def build():
    with Image.open(ROOT / 'web/assets/aura.webp') as image:
        pixels = np.asarray(image.convert('RGBA'), dtype=np.float32).copy()
    rgb = pixels[:, :, :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    chroma = hi-lo
    pixels[:, :, 0] = hi
    pixels[:, :, 1] = lo + chroma*.10
    pixels[:, :, 2] = lo + chroma*.06
    output = io.BytesIO()
    Image.fromarray(pixels.clip(0, 255).astype('uint8'), 'RGBA').save(
        output, 'WEBP', lossless=True, method=4)
    return output.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = build()
    if args.check:
        if not OUTPUT.is_file() or OUTPUT.read_bytes() != data:
            parser.exit(1, 'Speed-aura icon differs from its source.\n')
        print('Speed-aura icon matches its source.')
    else:
        OUTPUT.write_bytes(data)
        print(OUTPUT)


if __name__ == '__main__':
    main()
