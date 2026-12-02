"""Recolor the blue aura as the orange-fruit time pickup (Pillow/NumPy)."""
import argparse
import io
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'web/assets/time-aura-orange.webp'
# The fruit's base dye is RGB (255, 149, 18). Preserve the blue aura's
# luminance range and transparency while mapping its chroma to this hue.
ORANGE_GREEN_FRACTION = (149 - 18) / (255 - 18)


def build():
    with Image.open(ROOT / 'web/assets/aura.webp') as image:
        pixels = np.asarray(image.convert('RGBA'), dtype=np.float32).copy()
    rgb = pixels[:, :, :3]
    hi, lo = rgb.max(axis=2), rgb.min(axis=2)
    chroma = hi - lo
    pixels[:, :, 0] = hi
    pixels[:, :, 1] = lo + chroma * ORANGE_GREEN_FRACTION
    pixels[:, :, 2] = lo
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
            parser.exit(1, 'Time-aura icon differs from its source.\n')
        print('Time-aura icon matches its source.')
    else:
        OUTPUT.write_bytes(data)
        print(OUTPUT)


if __name__ == '__main__':
    main()
