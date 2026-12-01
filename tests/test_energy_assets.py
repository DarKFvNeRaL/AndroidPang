"""Current energy-character atlas integrity; not a visual-quality test."""
from pathlib import Path
import json
import unittest

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
MATCHED = ROOT / 'art/energy-character/matched-walk'
CHARACTER = ROOT / 'art/energy-character/character-match'
SOURCES = {
    'walk-matched': MATCHED / 'walk-matched.webp',
    **{f'matched-{name}': CHARACTER / f'{name}.webp' for name in
       ('idle', 'climb', 'descend', 'shoot-up', 'shoot-diagonal')},
}
STILLS = {'matched-turn-front', 'matched-turn-back', 'matched-raise-both', 'matched-ladder-mid'}


def metadata():
    script = (WEB / 'energy-motion-data.js').read_text(encoding='utf-8')
    return json.loads(script.split('const energyMeta = ', 1)[1].strip().removesuffix(';'))


def visible(img):
    # Lossless WebP may rewrite RGB beneath transparent pixels.
    background = Image.new('RGBA', img.size, (0, 0, 0, 255))
    background.alpha_composite(img)
    return img.getchannel('A').tobytes(), background.convert('RGB').tobytes()


class EnergyAssetsTest(unittest.TestCase):
    def test_compact_atlases_keep_current_frame_pixels(self):
        meta = metadata()
        self.assertEqual(meta['cell'], [384, 640])
        self.assertEqual(set(meta['states']), set(SOURCES) | STILLS)
        for name, source in SOURCES.items():
            state = meta['states'][name]
            x0, y0, w, h = state['crop']
            with Image.open(source) as source_sheet, Image.open(WEB / state['file']) as compact_sheet:
                original, compact = source_sheet.convert('RGBA'), compact_sheet.convert('RGBA')
                self.assertEqual(compact.size, (4*w, 6*h), name)
                for i in range(24):
                    a = original.crop(((i % 4)*384+x0, (i // 4)*640+y0,
                                       (i % 4)*384+x0+w, (i // 4)*640+y0+h))
                    b = compact.crop(((i % 4)*w, (i // 4)*h, (i % 4+1)*w, (i // 4+1)*h))
                    self.assertEqual(visible(a), visible(b), (name, i))

    def test_matched_still_keys_and_hands(self):
        states = metadata()['states']
        for name in STILLS:
            state = states[name]
            x, y, w, h = state['crop']
            self.assertEqual(state['frameCount'], 1)
            with Image.open(CHARACTER / (name.removeprefix('matched-') + '.webp')) as original, \
                 Image.open(WEB / state['file']) as compact:
                self.assertEqual(visible(original.convert('RGBA').crop((x, y, x+w, y+h))),
                                 visible(compact.convert('RGBA')), name)
        for name in ('matched-shoot-up', 'matched-shoot-diagonal'):
            self.assertTrue(all(frame['palm'] and frame['hands'] for frame in states[name]['frameData']))
        self.assertEqual(len(states['matched-shoot-up']['frameData'][0]['hands']), 2)

    def test_matched_walk_uses_supplied_frames_without_green_or_flow_warp(self):
        state = metadata()['states']['walk-matched']
        self.assertEqual(state['frameCount'], 24)
        self.assertEqual(state['rootMotionPerCycle'], [0, 0])
        self.assertAlmostEqual(state['cadenceDistancePerCycle'], 748.8)
        self.assertEqual([f['sourceFrame'] for f in state['frameData']], list(range(1, 25)))
        self.assertTrue(all(abs(f['registrationShift']) <= 8 for f in state['frameData']))
        # Frame 4's original opaque chroma-green boot gap was removed.
        with Image.open(SOURCES['walk-matched']).convert('RGBA') as sheet:
            red, green, blue, alpha = sheet.split()
            excess = ImageChops.subtract(green, ImageChops.lighter(red, blue))
            self.assertLessEqual(ImageChops.multiply(excess, alpha).getextrema()[1], 25)
            self.assertEqual(sheet.getpixel((3*384+185, 534))[3], 0)

    def test_boot_anchors_exist_for_every_current_frame(self):
        for name, state in metadata()['states'].items():
            for frame in state['frameData']:
                self.assertEqual(len(frame['boots']), 2, name)
                self.assertTrue(all(len(point) == 2 and 0 <= point[0] <= 384 and 0 <= point[1] <= 640
                                    for point in frame['boots']), name)

    def test_each_crop_has_a_transparent_border_for_worker_sampling(self):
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

    def test_current_motion_maps_are_neutral_and_match_frame_grid(self):
        for name, state in metadata()['states'].items():
            with Image.open(WEB / state['flow']) as flow:
                self.assertEqual(flow.mode, 'RGB', name)
                mw, mh = state['mapCell']
                columns, rows = (4, 6) if state['frameCount'] > 1 else (1, 1)
                self.assertEqual(flow.size, (columns*mw, rows*mh), name)
                self.assertEqual(flow.getextrema(), ((128, 128), (128, 128), (255, 255)), name)


if __name__ == '__main__':
    unittest.main()
