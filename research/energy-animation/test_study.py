"""Mechanical checks for the unfinished animation study.

These tests exercise the sheets and sampled coordinates, not artistic quality,
subframe behavior, or whether a hand visibly wraps around a rung.
"""
from functools import lru_cache
from pathlib import Path
import hashlib
import json
import math
import unittest

from PIL import Image, ImageChops, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'art/energy-character/animation-pack'
META = json.loads((PACK / 'metadata.json').read_text(encoding='utf-8'))
NAMES = {'Idle', 'Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder',
         'Shoot_Up', 'Shoot_Up_Left', 'Shoot_Up_Right'}
# The user accepted these; neither their images nor their metadata should
# change during the walk/ladder revision.
PRESERVED = {
    'Idle': ('23def074bd04a1aebe726123d85d8011ea8543af8e8e5b36652a8a77113ef5aa',
             'ea79cdd9dfbe325909ba25976bd93e715b42353e444d2c9b4e624e490fb35ca2'),
    'Shoot_Up': ('95a28f161dbc86df529fdf2e9065099cbac86af90affd66d10b63bfa16c2c80b',
                 'bd5a802649ef630c08d483adcc6ecd2398e78b71456cbdd039543d68d8906c6d'),
    'Shoot_Up_Left': ('bed8880424903b5ae73e5fad98e075f1a4b2016e249e0b04c6678c891834e98f',
                      'abd9c14585a261ed3509d99d2598010b5d64c431f02f475aaf3d6a0c2cb99396'),
    'Shoot_Up_Right': ('58199abd6be968cd55be1fd51402d5b711672d652ec58f811045110bb7e4d4e9',
                       '55e9768eb5cb19df7a7f8613d7e2da0c517169d5cae083815764df9aab87bb00'),
}


@lru_cache(maxsize=2)
def sheet(name):
    with Image.open(PACK / META['animations'][name]['file']) as image:
        return image.convert('RGBA')


def frame(name, i):
    a = META['animations'][name]
    w, h, c = META['cell']['width'], META['cell']['height'], a['columns']
    x, y = (i % c) * w, (i // c) * h
    return sheet(name).crop((x, y, x + w, y + h))


def visible_bytes(img):
    # Lossless WebP is free to change the RGB of fully transparent pixels.
    # Compare both alpha and visible pixels over black, not hidden RGB data.
    background = Image.new('RGBA', img.size, (0, 0, 0, 255))
    background.alpha_composite(img)
    return img.getchannel('A').tobytes(), background.convert('RGB').tobytes()


def visible_sole_bottom(alpha, x, y):
    """Bottom visible pixel near the nominal sole, not a full visual sign-off."""
    left, top = round(x) - 6, math.floor(y) - 25
    area = alpha.crop((left, top, round(x) + 7, math.ceil(y) + 15))
    box = area.point(lambda p: 255 if p > 127 else 0).getbbox()
    return None if box is None else top + box[3] - 1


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

    def test_accepted_idle_and_shooting_are_unchanged(self):
        for name, (sheet_hash, metadata_hash) in PRESERVED.items():
            a = META['animations'][name]
            self.assertEqual(hashlib.sha256((PACK / a['file']).read_bytes()).hexdigest(), sheet_hash, name)
            canonical = json.dumps(a, sort_keys=True, separators=(',', ':')).encode()
            self.assertEqual(hashlib.sha256(canonical).hexdigest(), metadata_hash, name)

    def test_mirror_and_ladder_descent(self):
        for left, right in [('Walk_Left', 'Walk_Right'), ('Shoot_Up_Left', 'Shoot_Up_Right')]:
            for i in range(24):
                expected = Image.new('RGBA', (384, 640))
                expected.alpha_composite(ImageOps.mirror(frame(right, i)), (1, 0))
                self.assertEqual(visible_bytes(expected), visible_bytes(frame(left, i)), (left, i))
        for i in range(24):
            source = (-i) % 24
            climb = META['animations']['Climb_Ladder']['frameData'][source]
            down = META['animations']['Descend_Ladder']['frameData'][i]
            self.assertEqual(down['ladderPhase'], climb['ladderPhase'])
            for part in ('leftFoot', 'rightFoot'):
                self.assertEqual(down['contacts'][part], climb['contacts'][part], (i, part))
            up_img, down_img = frame('Climb_Ladder', source), frame('Descend_Ladder', i)
            self.assertEqual(visible_bytes(up_img.crop((0, 340, 384, 640))),
                             visible_bytes(down_img.crop((0, 340, 384, 640))), i)
            # Descent has its own lower arms, rather than the climb artwork reversed.
            self.assertNotEqual(visible_bytes(up_img.crop((0, 0, 384, 340))),
                                visible_bytes(down_img.crop((0, 0, 384, 340))), i)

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
                contacts = data['contacts']
                self.assertTrue(any(contacts[p]['planted'] for p in ('leftHand', 'rightHand')), (name, i))
                self.assertTrue(any(contacts[p]['planted'] for p in ('leftFoot', 'rightFoot')), (name, i))
                origin = 207.5 + 90 * data['ladderPhase']
                alpha = frame(name, i).getchannel('A')
                for part, contact in contacts.items():
                    if not contact['planted']:
                        continue
                    x, y = contact['point']
                    error = (y - origin + a['rungPitch'] / 2) % a['rungPitch'] - a['rungPitch'] / 2
                    self.assertLess(abs(error), .02, (name, i, part, error))
                    area = alpha.crop((round(x)-2, round(y)-2, round(x)+3, round(y)+3))
                    self.assertGreater(area.getextrema()[1], 128, (name, i, part))
                    if part.endswith('Foot'):
                        bottom = visible_sole_bottom(alpha, x, y)
                        self.assertIsNotNone(bottom, (name, i, part))
                        self.assertLessEqual(abs(bottom - y), 1, (name, i, part, bottom, y))

    def test_sampled_ladder_hands_are_near_visible_fingertips(self):
        # This is a color/position proxy for the supplied glove art, not proof
        # that fingers wrap or that every animation subframe has perfect grip.
        for name in ('Climb_Ladder', 'Descend_Ladder'):
            for i, data in enumerate(META['animations'][name]['frameData']):
                img = frame(name, i)
                for part in ('leftHand', 'rightHand'):
                    contact = data['contacts'][part]
                    if not contact['planted']:
                        continue
                    x, y = map(round, contact['point'])
                    area = img.crop((x-3, y-3, x+4, y+4))
                    pixels = (area.getpixel((px, py)) for py in range(area.height) for px in range(area.width))
                    fingertips = sum(r > 130 and g > 70 and r > g+20 and g > b+10 and alpha > 200
                                     for r, g, b, alpha in pixels)
                    self.assertGreater(fingertips, 0, (name, i, part))

    def test_walk_support_on_floor(self):
        for name in ['Walk_Left', 'Walk_Right']:
            a = META['animations'][name]
            for i, data in enumerate(a['frameData']):
                alpha = frame(name, i).getchannel('A')
                self.assertLessEqual(alpha.crop((0, 590, 384, 640)).getextrema()[1], 127, (name, i))
                self.assertTrue(any(c['planted'] for c in data['contacts'].values()), (name, i))
                for contact in data['contacts'].values():
                    if not contact['planted']:
                        continue
                    x, y = contact['point']
                    self.assertLess(abs(y - 590), 1)
                    bottom = visible_sole_bottom(alpha, x, y)
                    self.assertIsNotNone(bottom, (name, i, x, y))
                    self.assertLessEqual(abs(bottom - y), 1, (name, i, bottom, y))

    def test_planted_contact_world_motion_including_loop_boundary(self):
        for name in ['Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder']:
            a = META['animations'][name]
            for i in range(24):
                a0 = a['frameData'][i]['contacts']
                a1 = a['frameData'][(i + 1) % 24]['contacts']
                for part in a0:
                    if not (a0[part]['planted'] and a1[part]['planted']):
                        continue
                    for axis in (0, 1):
                        p0 = a0[part]['point'][axis] + a['rootMotionPerCycle'][axis] * i / 24
                        p1 = a1[part]['point'][axis] + a['rootMotionPerCycle'][axis] * (i + 1) / 24
                        self.assertLess(abs(p1 - p0), .02, (name, i, part, axis, p0, p1))

    def test_loop_boundary_has_no_large_pixel_jump(self):
        # A rough regression guard only; pixel distance cannot judge natural motion.
        for name in ('Walk_Left', 'Walk_Right', 'Climb_Ladder', 'Descend_Ladder'):
            images = []
            for i in range(24):
                fg = frame(name, i)
                bg = Image.new('RGBA', fg.size, (0, 0, 0, 255))
                bg.alpha_composite(fg)
                images.append(bg.convert('RGB'))
            changes = [sum(ImageStat.Stat(ImageChops.difference(images[i], images[(i + 1) % 24])).mean)/3
                       for i in range(24)]
            self.assertLess(changes[-1], 1.8 * sum(changes) / 24, (name, changes))

    def test_offline_metadata_matches_json(self):
        source = (PACK / 'metadata.js').read_text(encoding='utf-8')
        self.assertTrue(source.startswith('window.ENERGY_STUDY = '))
        parsed = json.loads(source.removeprefix('window.ENERGY_STUDY = ').strip().removesuffix(';'))
        self.assertEqual(parsed, META)


if __name__ == '__main__':
    unittest.main()
