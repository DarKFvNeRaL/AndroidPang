"""Mechanical checks for the unfinished animation study.

These tests verify files and coordinate math, not artistic quality or whether a
hand visibly grips a rung. Do not interpret a pass as production approval.
"""
from pathlib import Path
import json
import math
import unittest

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'art/energy-character/animation-pack'
META = json.loads((PACK / 'metadata.json').read_text(encoding='utf-8'))
NAMES = {'Idle', 'Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder',
         'Shoot_Up', 'Shoot_Up_Left', 'Shoot_Up_Right'}


def frame(name, i):
    a = META['animations'][name]
    img = Image.open(PACK / a['file']).convert('RGBA')
    w, h, c = META['cell']['width'], META['cell']['height'], a['columns']
    x, y = (i % c) * w, (i // c) * h
    return img.crop((x, y, x + w, y + h))


def visible_bytes(img):
    # Lossless WebP is free to change the RGB of fully transparent pixels.
    # Compare both alpha and visible pixels over black, not hidden RGB data.
    background = Image.new('RGBA', img.size, (0, 0, 0, 255))
    background.alpha_composite(img)
    return img.getchannel('A').tobytes(), background.convert('RGB').tobytes()


class StudyTests(unittest.TestCase):
    def test_eight_declared_alpha_sheets(self):
        self.assertEqual(set(META['animations']), NAMES)
        self.assertIn('unfinished', META['status'])
        for name, a in META['animations'].items():
            with self.subTest(name=name):
                self.assertEqual(a['frameCount'], 24)
                self.assertEqual(a['fps'], 24)
                self.assertEqual(len(a['frameData']), 24)
                with Image.open(PACK / a['file']) as img:
                    self.assertEqual(img.size, (1536, 3840))
                    self.assertEqual(img.mode, 'RGBA')
                    self.assertEqual(img.getpixel((0, 0))[3], 0)
                for i in range(24):
                    bbox = frame(name, i).getchannel('A').getbbox()
                    self.assertIsNotNone(bbox)
                    self.assertGreater(bbox[0], 0)
                    self.assertGreater(bbox[1], 0)
                    self.assertLess(bbox[2], 384)
                    self.assertLess(bbox[3], 640)

    def test_mirror_and_reverse(self):
        for i in range(24):
            for left, right in [('Walk_Left', 'Walk_Right'), ('Shoot_Up_Left', 'Shoot_Up_Right')]:
                expected = Image.new('RGBA', (384, 640))
                expected.alpha_composite(ImageOps.mirror(frame(right, i)), (1, 0))
                self.assertEqual(visible_bytes(expected), visible_bytes(frame(left, i)))
            self.assertEqual(visible_bytes(frame('Descend_Ladder', i)),
                             visible_bytes(frame('Climb_Ladder', (-i) % 24)))

    def test_effect_origin_is_on_drawn_palm(self):
        for name in ['Shoot_Up', 'Shoot_Up_Left', 'Shoot_Up_Right']:
            a = META['animations'][name]
            self.assertAlmostEqual(math.hypot(*a['effectDirection']), 1., places=5)
            for i, data in enumerate(a['frameData']):
                x, y = map(round, data['palm'])
                self.assertGreater(frame(name, i).getpixel((x, y))[3], 128, (name, i))

    def test_ladder_support_landmarks_follow_rung_grid(self):
        for name in ['Climb_Ladder', 'Descend_Ladder']:
            a = META['animations'][name]
            for i, data in enumerate(a['frameData']):
                origin = 207.5 + 90 * data['ladderPhase']
                for part, contact in data['contacts'].items():
                    if not contact['planted']:
                        continue
                    x, y = contact['point']
                    error = (y - origin + a['rungPitch'] / 2) % a['rungPitch'] - a['rungPitch'] / 2
                    self.assertLess(abs(error), .02, (name, i, part, error))
                    # Point can lie on an antialiased edge; look within 2px.
                    alpha = frame(name, i).getchannel('A')
                    area = alpha.crop((round(x)-2, round(y)-2, round(x)+3, round(y)+3))
                    self.assertGreater(area.getextrema()[1], 128, (name, i, part))

    def test_walk_support_on_floor(self):
        for name in ['Walk_Left', 'Walk_Right']:
            a = META['animations'][name]
            for i, data in enumerate(a['frameData']):
                for contact in data['contacts'].values():
                    if not contact['planted']:
                        continue
                    x, y = contact['point']
                    self.assertLess(abs(y - 590), 1)
                    alpha = frame(name, i).getchannel('A')
                    area = alpha.crop((round(x)-3, round(y)-3, round(x)+4, round(y)+2))
                    self.assertGreater(area.getextrema()[1], 128, (name, i, x, y))

    def test_planted_contact_world_motion_between_samples(self):
        for name in ['Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder']:
            a = META['animations'][name]
            for i in range(23):
                a0, a1 = a['frameData'][i]['contacts'], a['frameData'][i + 1]['contacts']
                for part in a0:
                    if not (a0[part]['planted'] and a1[part]['planted']):
                        continue
                    for axis in (0, 1):
                        p0 = a0[part]['point'][axis] + a['rootMotionPerCycle'][axis] * i / 24
                        p1 = a1[part]['point'][axis] + a['rootMotionPerCycle'][axis] * (i + 1) / 24
                        self.assertLess(abs(p1 - p0), .02, (name, i, part, axis, p0, p1))

    def test_offline_metadata_matches_json(self):
        source = (PACK / 'metadata.js').read_text(encoding='utf-8')
        self.assertTrue(source.startswith('window.ENERGY_STUDY = '))
        parsed = json.loads(source.removeprefix('window.ENERGY_STUDY = ').strip().removesuffix(';'))
        self.assertEqual(parsed, META)


if __name__ == '__main__':
    unittest.main()
