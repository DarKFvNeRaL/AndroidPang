"""Runtime energy-character atlas integrity; not a visual-quality test."""
from pathlib import Path
import json
import unittest

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
STUDY = ROOT / 'art/energy-character/animation-pack'
SOURCES = {'idle': 'Idle', 'walk': 'Walk_Right', 'climb': 'Climb_Ladder',
           'descend': 'Descend_Ladder', 'shoot': 'Shoot_Up'}
TRANSITIONS = {'turn-front', 'turn-back', 'attack-mid', 'ladder-mid'}


def metadata():
    script = (WEB / 'energy-motion-data.js').read_text(encoding='utf-8')
    return json.loads(script.split('const energyMeta = ', 1)[1].strip().removesuffix(';'))


def visible(img):
    # Lossless WebP may rewrite RGB beneath transparent pixels.
    background = Image.new('RGBA', img.size, (0, 0, 0, 255))
    background.alpha_composite(img)
    return img.getchannel('A').tobytes(), background.convert('RGB').tobytes()


class EnergyAssetsTest(unittest.TestCase):
    def test_compact_atlases_keep_the_reviewed_frame_pixels(self):
        meta = metadata()
        self.assertEqual(meta['cell'], [384, 640])
        self.assertEqual(set(meta['states']), set(SOURCES) | TRANSITIONS)
        for name, source in SOURCES.items():
            state = meta['states'][name]
            x0, y0, w, h = state['crop']
            original = Image.open(STUDY / f'sheets/WIP_{source}.webp').convert('RGBA')
            compact = Image.open(WEB / state['file']).convert('RGBA')
            self.assertEqual(compact.size, (4*w, 6*h), name)
            for i in range(24):
                a = original.crop(((i % 4)*384+x0, (i // 4)*640+y0,
                                   (i % 4)*384+x0+w, (i // 4)*640+y0+h))
                b = compact.crop(((i % 4)*w, (i // 4)*h, (i % 4+1)*w, (i // 4+1)*h))
                self.assertEqual(visible(a), visible(b), (name, i))

    def test_each_crop_has_a_transparent_border_for_worker_flow_sampling(self):
        # The software shader clamps within a compact crop. The generator's
        # transparent margin makes those samples equivalent to the full cell.
        for name, state in metadata()['states'].items():
            _, _, w, h = state['crop']
            with Image.open(WEB / state['file']) as atlas:
                for frame in range(state['frameCount']):
                    alpha = atlas.crop(((frame % 4)*w, (frame // 4)*h,
                                        (frame % 4+1)*w, (frame // 4+1)*h)).getchannel('A')
                    box = alpha.getbbox()
                    if box:
                        self.assertGreaterEqual(box[0], 1, (name, frame))
                        self.assertGreaterEqual(box[1], 1, (name, frame))
                        self.assertLessEqual(box[2], w-1, (name, frame))
                        self.assertLessEqual(box[3], h-1, (name, frame))

    def test_material_maps_have_aligned_nonflat_normals_and_occlusion(self):
        for name, state in metadata()['states'].items():
            with Image.open(WEB / state['file']) as albedo, Image.open(WEB / state['material']) as material:
                self.assertEqual(material.mode, 'RGB', name)
                w, h = state['crop'][2:]
                mw, mh = state['mapCell']
                self.assertEqual((mw, mh), ((w+1)//2, (h+1)//2), name)
                columns, rows = (4, 6) if state['frameCount'] > 1 else (1, 1)
                self.assertEqual(albedo.size, (columns*w, rows*h), name)
                self.assertEqual(material.size, (columns*mw, rows*mh), name)
                limits = material.getextrema()
            self.assertLess(limits[0][0], 115, name)
            self.assertGreater(limits[0][1], 140, name)
            self.assertLess(limits[1][0], 115, name)
            self.assertGreater(limits[1][1], 140, name)
            self.assertLess(limits[2][0], 245, name)
            self.assertEqual(limits[2][1], 255, name)

    def test_motion_maps_match_the_frame_grid(self):
        for name, state in metadata()['states'].items():
            with Image.open(WEB / state['flow']) as flow:
                self.assertEqual(flow.mode, 'RGB', name)
                mw, mh = state['mapCell']
                columns, rows = (4, 6) if state['frameCount'] > 1 else (1, 1)
                self.assertEqual(flow.size, (columns*mw, rows*mh), name)
                self.assertEqual(flow.getextrema()[2], (255, 255), name)
                if name in ('walk', 'climb', 'descend'):
                    self.assertLess(flow.getextrema()[0][0], 127, name)
                    self.assertGreater(flow.getextrema()[0][1], 129, name)
                if not state['loop']:
                    w, h = state['mapCell']
                    n = state['frameCount']-1
                    last = flow.crop(((n%4)*w, (n//4)*h, (n%4+1)*w, (n//4+1)*h))
                    self.assertEqual(last.getextrema(), ((128, 128), (128, 128), (255, 255)), name)
            if name in TRANSITIONS:
                self.assertEqual(state['frameCount'], 1, name)
                self.assertTrue((WEB / state['file']).is_file(), name)


if __name__ == '__main__':
    unittest.main()
