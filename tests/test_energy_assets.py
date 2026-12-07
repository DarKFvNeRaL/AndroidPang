"""Current energy-character atlas integrity; not a visual-quality test.

PopAttackV2NewModels: Marcos is built by tools/build_marcos.py from the user's
clean PNG sets (art/hero animations). Every state ships twice at half the
logical density (scale 0.5 of the 384 x 640 coordinate space, lossless WebP):
the full clip for Normal graphics and a `-low` variant (every other frame of
clips with 24+ frames) for Low graphics and the software lighting fallback.
"""
from pathlib import Path
import json
import math
import unittest

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
# Frame counts of the supplied clips (after the user's duplicate removal).
FRAMES = {'matched-idle': 58, 'walk-matched': 33, 'matched-shoot-up': 11,
          'matched-shoot-diagonal': 14, 'matched-climb': 47, 'matched-fall': 5,
          'matched-land': 25}
LOOPS = {'matched-idle', 'walk-matched', 'matched-climb'}
BASES = set(FRAMES)


def metadata():
    script = (WEB / 'energy-motion-data.js').read_text(encoding='utf-8')
    return json.loads(script.split('const energyMeta = ', 1)[1].strip().removesuffix(';'))


def grid(state):
    columns = state['columns']
    rows = math.ceil(state['frameCount'] / columns)
    return columns, rows


class EnergyAssetsTest(unittest.TestCase):
    def test_states_ship_full_and_low_variants(self):
        meta = metadata()
        self.assertEqual(meta['cell'], [384, 640])
        self.assertEqual(set(meta['states']), BASES | {f'{b}-low' for b in BASES})
        for base in BASES:
            full, low = meta['states'][base], meta['states'][f'{base}-low']
            # Both variants ship at half the logical density (the approved
            # 720p art pass): the hero paints ~140 px tall on a 720p buffer
            # and ~210 px at the Full HD cap, so denser cells only added
            # texture-upload, fill and decode cost. Smoothness lives in the
            # baked frame count, which only the full variant keeps at 48.
            self.assertEqual(full['scale'], .5, base)
            self.assertEqual(low['scale'], .5, base)
            self.assertEqual(full['crop'], low['crop'], base)
            self.assertEqual(full['crop'][2] % 2, 0, base)
            self.assertEqual(full['crop'][3] % 2, 0, base)
            n = FRAMES[base]
            self.assertEqual(full['frameCount'], n, base)
            self.assertEqual(low['frameCount'], math.ceil(n / 2) if n >= 24 else n, base)
            self.assertEqual(full['loop'], base in LOOPS, base)
            self.assertEqual(len(full['frameData']), full['frameCount'], base)
            self.assertEqual(len(low['frameData']), low['frameCount'], base)
            # The low set holds exactly the even frames of a long clip;
            # shorter clips pass through whole.
            step = 2 if n >= 24 else 1
            self.assertEqual(low['frameData'], full['frameData'][::step], base)

    def test_atlas_dimensions_match_their_grids(self):
        for name, state in metadata()['states'].items():
            x0, y0, w, h = state['crop']
            self.assertTrue(0 <= x0 and 0 <= y0 and x0+w <= 384 and y0+h <= 640, name)
            columns, rows = grid(state)
            scale = state['scale']
            cw, ch = round(w*scale), round(h*scale)
            with Image.open(WEB / state['file']) as atlas:
                self.assertEqual(atlas.size, (columns*cw, rows*ch), name)
            with Image.open(WEB / state['material']) as material:
                self.assertEqual(material.mode, 'RGB', name)
                mw, mh = state['mapCell']
                # Material maps are built from the logical cells and land at
                # the same pixel size as the shipped half-density color cells.
                self.assertEqual((mw, mh), (w//2, h//2), name)
                self.assertEqual(material.size, (columns*mw, rows*mh), name)

    def test_shots_carry_palms(self):
        states = metadata()['states']
        for name in ('matched-shoot-up', 'matched-shoot-diagonal',
                     'matched-shoot-up-low', 'matched-shoot-diagonal-low'):
            self.assertTrue(all(len(frame['palm']) == 2 for frame in states[name]['frameData']), name)
        # The diagonal beam starts at the raised hand of the final frame:
        # right of the body pivot and well above the feet.
        palm = states['matched-shoot-diagonal']['frameData'][-1]['palm']
        self.assertGreater(palm[0], 192 + 60)
        self.assertLess(palm[1], 300)

    def test_matched_walk_keeps_supplied_frames_and_cadence(self):
        state = metadata()['states']['walk-matched']
        self.assertEqual(state['frameCount'], 33)
        # One cycle covers the measured planted-sole travel (731 source px at
        # the walk set's scale), so the feet do not slide.
        self.assertAlmostEqual(state['cadenceDistancePerCycle'], 343.43, places=1)
        sources = [f['sourceFrame'] for f in state['frameData']]
        self.assertEqual((sources[0], sources[-1]), (106, 146))
        self.assertEqual(sources, sorted(sources))

    def test_boot_anchors_exist_for_every_current_frame(self):
        for name, state in metadata()['states'].items():
            for frame in state['frameData']:
                self.assertEqual(len(frame['boots']), 2, name)
                self.assertTrue(all(len(point) == 2 and 0 <= point[0] <= 384 and 0 <= point[1] <= 640
                                    for point in frame['boots']), name)

    def test_climb_is_a_closed_loop_of_supplied_frames(self):
        state = metadata()['states']['matched-climb']
        sources = [f['sourceFrame'] for f in state['frameData']]
        self.assertEqual((len(sources), sources[0], sources[-1]), (47, 26, 83))
        self.assertTrue(state['loop'])

    def test_fall_and_landing_use_the_falling_set(self):
        states = metadata()['states']
        self.assertEqual([f['sourceFrame'] for f in states['matched-fall']['frameData']],
                         [410, 411, 412, 414, 415])
        land = [f['sourceFrame'] for f in states['matched-land']['frameData']]
        self.assertEqual((land[0], land[-1]), (416, 446))
        self.assertFalse(states['matched-fall']['loop'])

    def test_each_crop_has_a_transparent_border_for_worker_sampling(self):
        for name, state in metadata()['states'].items():
            _, _, w, h = state['crop']
            columns, _ = grid(state)
            cw, ch = round(w*state['scale']), round(h*state['scale'])
            with Image.open(WEB / state['file']) as atlas:
                sheet = atlas.convert('RGBA')
            for frame in range(state['frameCount']):
                alpha = sheet.crop(((frame % columns)*cw, (frame // columns)*ch,
                                    (frame % columns+1)*cw, (frame // columns+1)*ch)).getchannel('A')
                box = alpha.getbbox()
                if box:
                    self.assertGreaterEqual(box[0], 1, (name, frame))
                    self.assertGreaterEqual(box[1], 1, (name, frame))
                    self.assertLessEqual(box[2], cw-1, (name, frame))
                    self.assertLessEqual(box[3], ch-1, (name, frame))

    def test_material_maps_have_aligned_nonflat_normals_and_occlusion(self):
        for name, state in metadata()['states'].items():
            with Image.open(WEB / state['material']) as material:
                limits = material.getextrema()
            self.assertLess(limits[0][0], 115, name)
            self.assertGreater(limits[0][1], 140, name)
            self.assertLess(limits[1][0], 115, name)
            self.assertGreater(limits[1][1], 140, name)
            self.assertLess(limits[2][0], 245, name)
            self.assertGreaterEqual(limits[2][1], 250, name)

    def test_current_motion_maps_are_neutral_and_match_frame_grid(self):
        for name, state in metadata()['states'].items():
            with Image.open(WEB / state['flow']) as flow:
                self.assertEqual(flow.mode, 'RGB', name)
                mw, mh = state['mapCell']
                columns, rows = grid(state)
                self.assertEqual(flow.size, (columns*mw, rows*mh), name)
                self.assertEqual(flow.getextrema(), ((128, 128), (128, 128), (255, 255)), name)


if __name__ == '__main__':
    unittest.main()
