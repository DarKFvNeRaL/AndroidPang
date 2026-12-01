"""Runtime energy-character atlas integrity; not a visual-quality test."""
from pathlib import Path
import json
import unittest

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
STUDY = ROOT / 'art/energy-character/animation-pack'
DIRECTIONAL = ROOT / 'art/energy-character/directional-motion'
REVISION = ROOT / 'art/energy-character/revision-motion'
MATCHED = ROOT / 'art/energy-character/matched-walk'
CHARACTER = ROOT / 'art/energy-character/character-match'
SOURCES = {
    'idle': STUDY / 'sheets/WIP_Idle.webp',
    'walk': STUDY / 'sheets/WIP_Walk_Right.webp',
    'climb': STUDY / 'sheets/WIP_Climb_Ladder.webp',
    'descend': STUDY / 'sheets/WIP_Descend_Ladder.webp',
    'shoot': STUDY / 'sheets/WIP_Shoot_Up.webp',
    'shoot-diagonal': STUDY / 'sheets/WIP_Shoot_Up_Right.webp',
    'walk-refined': DIRECTIONAL / 'walk-refined.webp',
    'shoot-both': DIRECTIONAL / 'shoot-up-both.webp',
    'walk-revision': REVISION / 'walk-24.webp',
    'walk-matched': MATCHED / 'walk-matched.webp',
    'shoot-up-revision': REVISION / 'shoot-up-hands-closer.webp',
    **{f'matched-{name}': CHARACTER / f'{name}.webp' for name in
       ('idle', 'climb', 'descend', 'shoot-up', 'shoot-diagonal')},
}
MATCHED_STILLS = {'matched-turn-front', 'matched-turn-back', 'matched-raise-both', 'matched-ladder-mid'}
TRANSITIONS = {'turn-front', 'turn-back', 'attack-mid', 'ladder-mid', 'raise-both', 'raise-diagonal'} | MATCHED_STILLS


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
            original = Image.open(source).convert('RGBA')
            compact = Image.open(WEB / state['file']).convert('RGBA')
            self.assertEqual(compact.size, (4*w, 6*h), name)
            for i in range(24):
                a = original.crop(((i % 4)*384+x0, (i // 4)*640+y0,
                                   (i % 4)*384+x0+w, (i // 4)*640+y0+h))
                b = compact.crop(((i % 4)*w, (i // 4)*h, (i % 4+1)*w, (i // 4+1)*h))
                self.assertEqual(visible(a), visible(b), (name, i))

    def test_new_stills_and_unwarped_action_maps(self):
        states = metadata()['states']
        for name in MATCHED_STILLS:
            state = states[name]
            x, y, w, h = state['crop']
            with Image.open(CHARACTER / (name.removeprefix('matched-') + '.webp')) as original, \
                 Image.open(WEB / state['file']) as compact:
                self.assertEqual(visible(original.convert('RGBA').crop((x, y, x+w, y+h))),
                                 visible(compact.convert('RGBA')), name)
        for name in (*MATCHED_STILLS, *(key for key in SOURCES if key.startswith('matched-'))):
            with Image.open(WEB / states[name]['flow']) as flow:
                self.assertEqual(flow.getextrema(), ((128, 128), (128, 128), (255, 255)), name)
        for name in ('matched-shoot-up', 'matched-shoot-diagonal'):
            self.assertTrue(all(frame['palm'] and frame['hands'] for frame in states[name]['frameData']))
        self.assertEqual(len(states['matched-shoot-up']['frameData'][0]['hands']), 2)

    def test_longer_walk_contacts_and_double_hand_landmarks(self):
        meta = metadata()['states']
        walk = meta['walk-refined']
        self.assertAlmostEqual(walk['rootMotionPerCycle'][0], 345.6)
        self.assertGreater(walk['rootMotionPerCycle'][0], meta['walk']['rootMotionPerCycle'][0] * 2)
        frame0 = walk['frameData'][0]['contacts']
        self.assertGreater(abs(frame0['footA']['point'][0] - frame0['footB']['point'][0]), 170)
        # Consecutive sampled planted landmarks cancel the authored root motion.
        # This is a contact proxy, not a claim of perfect subframe foot locking.
        for side in ('footA', 'footB'):
            for a, b in zip(walk['frameData'], walk['frameData'][1:]):
                first, second = a['contacts'][side], b['contacts'][side]
                if first['planted'] and second['planted']:
                    drift = second['point'][0] - first['point'][0] + 345.6 / 24
                    self.assertLess(abs(drift), .03, (side, drift))
                    self.assertAlmostEqual(first['point'][1], 589.64, places=2)
        both = meta['shoot-both']
        with Image.open(DIRECTIONAL / 'shoot-up-both.webp') as sheet:
            alpha = sheet.getchannel('A')
            for i, frame in enumerate(both['frameData']):
                x, y = frame['palm']
                # Midpoint lies between two separately visible gloves.
                for dx in (-24.3, 24.3):
                    px, py = round(x + dx) + (i % 4) * 384, round(y) + (i // 4) * 640
                    area = alpha.crop((px-3, py-3, px+4, py+4))
                    self.assertGreater(area.getextrema()[1], 128, (i, dx))

    def test_revision_contacts_hand_spacing_and_boot_anchors(self):
        states = metadata()['states']
        walk = states['walk-revision']
        self.assertAlmostEqual(walk['rootMotionPerCycle'][0], 374.4)
        for side in ('footA', 'footB'):
            for a, b in zip(walk['frameData'], walk['frameData'][1:]):
                first, second = a['contacts'][side], b['contacts'][side]
                if first['planted'] and second['planted']:
                    self.assertAlmostEqual(second['point'][0] - first['point'][0] + 374.4/24, 0, delta=.03)
        old, revised = states['shoot-both'], states['shoot-up-revision']
        widths = [row['handSeparation'] for row in revised['frameData']]
        self.assertGreater(widths[21], widths[22])
        self.assertGreater(widths[22], widths[23])
        self.assertEqual(old['frameData'][23]['palm'], revised['frameData'][23]['palm'])
        with Image.open(SOURCES['shoot-both']) as before, Image.open(SOURCES['shoot-up-revision']) as after:
            def cell(image, i):
                return image.crop(((i % 4)*384, (i // 4)*640, (i % 4+1)*384, (i // 4+1)*640))
            self.assertEqual(visible(cell(before, 21)), visible(cell(after, 21)))
            self.assertNotEqual(visible(cell(before, 22)), visible(cell(after, 22)))
            self.assertNotEqual(visible(cell(before, 23)), visible(cell(after, 23)))
        for name, state in states.items():
            for frame in state['frameData']:
                self.assertEqual(len(frame['boots']), 2, name)
                self.assertTrue(all(len(point) == 2 and 0 <= point[0] <= 384 and 0 <= point[1] <= 640
                                    for point in frame['boots']), name)

    def test_matched_walk_uses_supplied_frames_without_green_or_flow_warp(self):
        states = metadata()['states']
        state = states['walk-matched']
        self.assertEqual(state['frameCount'], 24)
        self.assertEqual(state['rootMotionPerCycle'], [0, 0])
        self.assertAlmostEqual(state['cadenceDistancePerCycle'],
                               states['walk-revision']['rootMotionPerCycle'][0] * 2)
        self.assertEqual([f['sourceFrame'] for f in state['frameData']], list(range(1, 25)))
        self.assertTrue(all(abs(f['registrationShift']) <= 8 for f in state['frameData']))
        # There was opaque chroma-green in the hole between the shoes of source
        # frame 4. Remove that backdrop without tinting opaque costume pixels.
        with Image.open(SOURCES['walk-matched']).convert('RGBA') as sheet:
            red, green, blue, alpha = sheet.split()
            excess = ImageChops.subtract(green, ImageChops.lighter(red, blue))
            # Resampling adjacent red/blue pixels may produce a slight neutral
            # green excess; no saturated chroma-green should remain visible.
            self.assertLessEqual(ImageChops.multiply(excess, alpha).getextrema()[1], 25)
            self.assertEqual(sheet.getpixel((3*384+185, 534))[3], 0, 'frame 4 boot gap is transparent')
        with Image.open(WEB / state['flow']) as flow:
            self.assertEqual(flow.getextrema(), ((128, 128), (128, 128), (255, 255)))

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
                if name in ('walk', 'walk-refined', 'walk-revision', 'climb', 'descend'):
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
