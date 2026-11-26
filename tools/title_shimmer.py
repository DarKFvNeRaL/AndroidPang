"""Bake the moving reflection only; the original title stays sharp underneath."""
from pathlib import Path
import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[1] / 'web/assets'
def bake(source, output):
    logo = Image.open(assets/source).convert('RGBA')
    logo.thumbnail((660, 220), Image.Resampling.LANCZOS)
    pixels = np.asarray(logo, dtype=float) / 255
    # Leave the black keylines alone. Soft metallic shoulders surround a hot core.
    ink = pixels[..., 3] * np.clip((pixels[..., :3].max(axis=2)-.14)/.65, 0, 1)
    y, x = np.indices(ink.shape)
    frames = []
    for n in range(28):
        phase = ((x + .44*y)/385 - n/28 + .31) % 1 - .5
        band = (.60*np.exp(-(phase/.112)**2) + .39*np.exp(-(phase/.031)**2)
                + .34*np.exp(-((phase-.155)/.028)**2))
        frame = Image.new('RGBA', logo.size, (255, 252, 227, 0))
        frame.putalpha(Image.fromarray(np.uint8(248 * ink * band)))
        frames.append(frame)
    frames[0].save(assets/output, save_all=True, append_images=frames[1:],
                   duration=50, loop=0, lossless=True, method=4)


if __name__ == '__main__':
    bake('pop-attack.webp', 'title-glint.webp')
    bake('neon-game-paused.webp', 'pause-glint.webp')
