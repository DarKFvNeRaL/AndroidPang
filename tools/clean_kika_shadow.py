"""Remove the shadow baked into Kika's V5 companion atlases.

The source PNGs (art/kika animations) carry a soft blue-grey ground shadow
under the paws; packing hardened it into a near-solid dark strip. The game
already paints its own soft oval (drawGroundShade in kika-dog.js), so the
baked strip is erased here. Kika's own pixels are never modified:

* only pixels in a band at the bottom of the drawn silhouette (the ground
  line) are considered;
* only cool / neutral dark pixels (the shadow colour; her fur, paws and
  outline are warm brown) or nearly transparent pixels are removed;
* any candidate within `keep` px of a warm (fur) pixel is kept, so her dark
  outline around the paws survives untouched;
* any candidate joined to fur above it by an unbroken run of visible pixels
  is kept: it is on a leg or paw, not on the floor;
* in frames with a real floor strip, the strip's continuation under the paws
  (dark pixels joined to it, never above the strip's top row) also goes.

Removed pixels become fully transparent (RGBA 0). Nothing else changes.

Usage: python3 tools/clean_kika_shadow.py [--dry-run] [--report path.json]
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

WEB = Path(__file__).resolve().parents[1] / 'web'
# (file, cell width, cell height, keep distance in px). V5 clips are cells
# 0..120 of a 16-column grid (kika-dog.js kikaYLen).
ATLASES = [
    ('assets/kika-motions-y.webp', 192, 168, 1),
    ('../tools/kika-source/kika-motions-hd-y.webp', 384, 336, 2),  # HD master (not shipped)
]
CLIPS = ['idleN', 'walkN', 'runN', 'pounceN', 'leapN', 'biteN', 'turnN', 'barkN']
LENS = [17, 31, 17, 20, 20, 6, 6, 6]
BAND = .075  # fraction of the cell height above the lowest solid row


def masks(cell, keep):
    rgb = cell[..., :3].astype(np.int16)
    alpha = cell[..., 3]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    solid = alpha >= 200
    rows = np.nonzero(solid.any(1))[0]
    if not len(rows):
        return None, None
    bottom = rows.max()
    top = max(0, bottom - int(round(cell.shape[0] * BAND)))
    band = np.zeros(alpha.shape, bool)
    band[top:, :] = True
    warm = (alpha > 0) & (r > b + 10) & (rgb.sum(-1) > 60)
    cool_dark = (alpha > 0) & (b >= r - 6) & (rgb.sum(-1) < 330)
    near_fur = ndimage.binary_dilation(warm, iterations=keep)
    # Floor, not leg: follow each column upwards through non-transparent
    # pixels; if that unbroken run reaches fur, the pixel belongs to her (a
    # dark mark on a leg, a paw pad) and is never touched. Floor shadow has
    # empty background above it.
    covered = np.zeros_like(warm)
    visible = alpha > 10
    for y in range(alpha.shape[0]):
        above = covered[y - 1] if y else np.zeros_like(warm[0])
        covered[y] = visible[y] & (warm[y] | above)
    shadow = band & cool_dark & ~near_fur & ~covered
    # Only shadow regions that lie on the ground: each connected piece must
    # reach the lowest rows of the band (the floor line), not float above it.
    lab, n = ndimage.label(shadow, structure=np.ones((3, 3)))
    if n:
        floor_rows = max(2, keep * 3)
        hits = np.unique(lab[max(top, bottom - floor_rows):, :])
        shadow = np.isin(lab, hits[hits > 0])
    # Ground frames (a real floor strip: a long horizontal run) also lose the
    # part of the strip that slides under the paws: dark pixels joined to the
    # strip at the strip's own height. Nothing above the strip's top row is
    # touched, so dark marks on a leg or paw stay as drawn. Frames without a
    # floor strip (in the air) keep only the strict rule above.
    if shadow.any() and longest_run(shadow) >= cell.shape[1] * .05:
        ys = np.nonzero(shadow)[0]
        strip_top = int(np.percentile(ys, 5))
        floor = band & cool_dark & ~near_fur
        floor[:strip_top, :] = False
        lab, n = ndimage.label(floor | shadow, structure=np.ones((3, 3)))
        hits = np.unique(lab[shadow])
        shadow = np.isin(lab, hits[hits > 0])
    return shadow, warm


def longest_run(mask):
    best = 0
    for row in mask:
        if not row.any():
            continue
        padded = np.concatenate([[0], row.astype(np.int8), [0]])
        edges = np.flatnonzero(np.diff(padded))
        best = max(best, int((edges[1::2] - edges[::2]).max()))
    return best


def clean(path, cw, ch, keep, dry, report):
    full = WEB / path
    image = np.array(Image.open(full).convert('RGBA'))
    before = image.copy()
    stats = []
    for j in range(sum(LENS)):
        r, c = divmod(j, 16)
        view = image[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw]
        shadow, warm = masks(view, keep)
        if shadow is None:
            stats.append(0)
            continue
        view[shadow] = 0
        stats.append(int(shadow.sum()))
    changed = np.any(image != before, axis=-1)
    warm_all = (before[..., 3] > 0) & (before[..., 0].astype(int) > before[..., 2].astype(int) + 10) \
        & (before[..., :3].astype(int).sum(-1) > 60)
    entry = dict(file=path, removedPixels=int(changed.sum()), warmPixelsChanged=int((changed & warm_all).sum()),
                 perClip={})
    i = 0
    for clip, n in zip(CLIPS, LENS):
        entry['perClip'][clip] = stats[i:i + n]
        i += n
    report.append(entry)
    if not dry:
        Image.fromarray(image, 'RGBA').save(full, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    return entry


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--report')
    args = parser.parse_args()
    report = []
    for path, cw, ch, keep in ATLASES:
        e = clean(path, cw, ch, keep, args.dry_run, report)
        print(f"{e['file']}: removed {e['removedPixels']} px, warm (fur) pixels changed {e['warmPixelsChanged']}")
        for clip, values in e['perClip'].items():
            print(f'  {clip:8s} per-frame removed: min {min(values)} max {max(values)}')
    if args.report:
        Path(args.report).write_text(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
