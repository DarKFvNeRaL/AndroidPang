"""Current energy-character atlas integrity; not a visual-quality test.

Every state ships twice at half the logical density (the user-approved 720p
art pass: scale 0.5 of the 384 x 640 coordinate space, lossless WebP): a
48-frame variant for Normal graphics and a 24-frame `-low` variant for Low
graphics and the software lighting fallback. Shot and still poses keep their
frame counts; the 12-frame hatch mount passes through both variants.
"""
from pathlib import Path
import json
import math
import unittest

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
MATCHED = ROOT / 'art/energy-character/matched-walk'
CHARACTER = ROOT / 'art/energy-character/character-match'
CYCLES = {
    'walk-matched': MATCHED / 'walk-matched.webp',
    **{f'matched-{name}': CHARACTER / f'{name}.webp' for name in
       ('idle', 'fall', 'climb', 'descend', 'shoot-up', 'shoot-diagonal',
        'shoot-horizontal')},
}
STILLS = {'matched-turn-front', 'matched-turn-back', 'matched-raise-both', 'matched-ladder-mid'}
SHORT = {'matched-hatch': 12}  # scrubbed by the transfer; same frames in both variants
BASES = set(CYCLES) | STILLS | set(SHORT)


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
            if base in CYCLES:
                self.assertEqual(full['frameCount'], 48, base)
                self.assertEqual(low['frameCount'], 24, base)
                self.assertEqual(full['columns'], 8, base)
                self.assertEqual(low['columns'], 4, base)
            elif base in SHORT:
                self.assertEqual(full['frameCount'], SHORT[base], base)
                self.assertEqual(low['frameCount'], SHORT[base], base)
            else:
                self.assertEqual((full['frameCount'], low['frameCount']), (1, 1), base)
            self.assertEqual(len(full['frameData']), full['frameCount'], base)
            self.assertEqual(len(low['frameData']), low['frameCount'], base)
            # The low set holds exactly the even (original-keyed) frames of
            # a 48-frame cycle; shorter sequences pass through whole.
            step = 2 if full['frameCount'] >= 48 else 1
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

    def test_shots_carry_palms_and_hands(self):
        states = metadata()['states']
        for name in ('matched-shoot-up', 'matched-shoot-diagonal', 'matched-shoot-horizontal',
                     'matched-shoot-up-low', 'matched-shoot-diagonal-low', 'matched-shoot-horizontal-low'):
            self.assertTrue(all(frame['palm'] and frame['hands'] for frame in states[name]['frameData']))
        self.assertEqual(len(states['matched-shoot-up']['frameData'][0]['hands']), 2)

    def test_matched_walk_keeps_supplied_frames_and_cadence(self):
        state = metadata()['states']['walk-matched']
        self.assertEqual(state['frameCount'], 48)
        self.assertEqual(state['rootMotionPerCycle'], [0, 0])
        self.assertAlmostEqual(state['cadenceDistancePerCycle'], 748.8)
        # Even frames are the 24 supplied drawings; odd frames are baked
        # optical-flow in-betweens referencing their neighbours.
        self.assertEqual([f['sourceFrame'] for f in state['frameData'][::2]], list(range(1, 25)))
        for i, frame in enumerate(state['frameData'][1::2]):
            self.assertIsNone(frame['sourceFrame'])
            self.assertEqual(frame['inBetweenOf'], [i+1, i % 24 + 2 if i < 23 else 1])
        self.assertTrue(all(abs(f['registrationShift']) <= 8 for f in state['frameData'][::2]))
        # The original opaque chroma-green boot gap stays removed.
        with Image.open(CYCLES['walk-matched']).convert('RGBA') as sheet:
            red, green, blue, alpha = sheet.split()
            excess = ImageChops.subtract(green, ImageChops.lighter(red, blue))
            self.assertLessEqual(ImageChops.multiply(excess, alpha).getextrema()[1], 25)

    def test_boot_anchors_exist_for_every_current_frame(self):
        for name, state in metadata()['states'].items():
            for frame in state['frameData']:
                self.assertEqual(len(frame['boots']), 2, name)
                self.assertTrue(all(len(point) == 2 and 0 <= point[0] <= 384 and 0 <= point[1] <= 640
                                    for point in frame['boots']), name)

    def test_rear_spacing_matches_agreed_percentages(self):
        # Hands 20% closer, boots 30% wider than the original rear drawing.
        state = metadata()['states']['matched-climb']
        contacts = state['frameData'][0]['contacts']
        back_scale = 452 / 850
        arm_in = (694-330)*.20/2*back_scale
        leg_out = (564-460)*.30/2*back_scale
        base_hands = (694-330)*back_scale
        base_feet = (564-460)*back_scale
        hands = contacts['rightHand']['point'][0] - contacts['leftHand']['point'][0]
        feet = contacts['rightFoot']['point'][0] - contacts['leftFoot']['point'][0]
        self.assertAlmostEqual(hands, base_hands - 2*arm_in, delta=.1)
        self.assertAlmostEqual(feet, base_feet + 2*leg_out, delta=.1)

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
