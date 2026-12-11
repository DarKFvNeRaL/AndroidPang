"""Rebuild Marcos's title medallion with his shoulder bag instead of the old launcher.

The shipped medallion (title-marcos-wave.webp / title-marcos-still.webp) came from
commit fe455bf's tools/title_mascot.py, whose sling_launcher() step matted out the
bag and painted the gameplay launcher in its place. The game no longer uses a gun,
so this replays that exact pipeline from git history with the launcher step skipped,
then applies the same 720 px resize as tools/resize_title_animations.py.

Proof: with the launcher step left ON the replay is byte-identical to the V5
assets, so the bag build differs only where the launcher used to be.

Usage: python3 tools/title_marcos_bag.py   (needs git history; ~5 minutes)
"""
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import resize_title_animations as R  # noqa: E402

COMMIT = 'fe455bf'
FILES = ['tools/title_mascot.py', 'tools/title_launcher.py', 'art/title-hero/sculpt.png', 'web/hero3d.js']


def main():
    with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as tmp:
        tmp = Path(tmp)
        for f in FILES:
            (tmp / f).parent.mkdir(parents=True, exist_ok=True)
            (tmp / f).write_bytes(subprocess.check_output(['git', 'show', f'{COMMIT}:{f}'], cwd=ROOT))
        (tmp / 'web/assets').mkdir(exist_ok=True)
        script = (tmp / 'tools/title_mascot.py').read_text()
        launcher = 'hero=ink_character(sling_launcher(hero, ROOT))'
        assert script.count(launcher) == 1
        script = script.replace(launcher, 'hero=ink_character(hero)')
        script = script[:script.index("pal=frames[0].convert('RGB')")]  # skip the download GIF
        (tmp / 'tools/title_mascot.py').write_text(script)
        subprocess.check_call([sys.executable, str(tmp / 'tools/title_mascot.py')], cwd=tmp)

        assets = ROOT / 'web/assets'
        (assets / 'title-marcos-still.webp').write_bytes((tmp / 'web/assets/title-hero-still.webp').read_bytes())
        wave = tmp / 'web/assets/title-hero-wave.webp'
        durs, frames = R.durations(wave), []
        with Image.open(wave) as im:
            for k in range(im.n_frames):
                im.seek(k)
                frames.append(R.resize_rgba(im, R.TARGETS['title-marcos-wave.webp']))
        frames[0].save(assets / 'title-marcos-wave.webp', 'WEBP', save_all=True, append_images=frames[1:],
                       duration=durs, loop=0, lossless=False, quality=R.QUALITY, alpha_quality=R.ALPHA_QUALITY,
                       method=6, background=(0, 0, 0, 0), minimize_size=True, allow_mixed=False)
    print('title-marcos-still.webp and title-marcos-wave.webp rebuilt with the bag')


if __name__ == '__main__':
    main()
