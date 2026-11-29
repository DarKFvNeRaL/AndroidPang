"""Focused checks for the authored walk and raised-rifle sprite atlases.

Run with the Pillow/numpy/scipy environment used by tools/build_hero_2d.py.
Visual review is still needed for anatomy; geometry alone cannot count hands.
"""
import importlib.util
import math
from pathlib import Path
import unittest

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('hero_atlas', ROOT / 'tools/build_hero_2d.py')
hero = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hero)


def projected_foot(hip, knee, foot, stretch, angle, bend, offset):
    upper_x, upper_y = knee[0]-hip[0], (knee[1]-hip[1])*stretch
    lower_x, lower_y = foot[0]-knee[0], (foot[1]-knee[1])*stretch
    return (hip[0] + offset + upper_x*math.cos(angle) - upper_y*math.sin(angle)
            + lower_x*math.cos(angle+bend) - lower_y*math.sin(angle+bend))


class HeroGaitTest(unittest.TestCase):
    def test_equal_opposing_foot_travel_on_every_frame(self):
        for rig in (hero.WALK_RIG, hero.SHOOT_RIG):
            (hip_l, knee_l, foot_l), (hip_r, knee_r, foot_r) = rig
            offsets = (300 - hip_l[0], 300 - hip_r[0])
            center = (foot_l[0] + offsets[0] + foot_r[0] + offsets[1]) / 2
            for frame in range(16):
                phase = 2 * math.pi * frame / 16
                displacement = hero.STRIDE * math.sin(phase)
                left, right = hero.gait_configuration(rig, phase)
                a_l, bend_l, stretch_l, offset_l = left
                a_r, bend_r, stretch_r, offset_r = right
                self.assertAlmostEqual(projected_foot(hip_l, knee_l, foot_l, stretch_l, a_l, bend_l, offset_l), center + displacement, places=6)
                self.assertAlmostEqual(projected_foot(hip_r, knee_r, foot_r, stretch_r, a_r, bend_r, offset_r), center - displacement, places=6)
                opposite_left, opposite_right = hero.gait_configuration(rig, phase + math.pi)
                self.assertAlmostEqual(bend_l, opposite_right[1], places=6)
                self.assertAlmostEqual(bend_r, opposite_left[1], places=6)
            self.assertAlmostEqual(hero.gait_configuration(rig, 0)[0][1], hero.KNEE_BEND)
            self.assertAlmostEqual(hero.gait_configuration(rig, math.pi)[1][1], hero.KNEE_BEND)

    def test_walk_frames_are_grounded(self):
        for name in ('walk', 'shoot-walk'):
            atlas = np.asarray(Image.open(ROOT / f'web/assets/hero-2d-{name}.webp').convert('RGBA'))
            for n in range(16):
                row, col = n // 4, n % 4
                self.assertTrue((atlas[row*320+304, col*256:(col+1)*256, 3] > 40).any(), (name, n))

    def test_aim_muzzle_is_vertical_and_grounded(self):
        for name, count in (('shoot-idle', 1), ('shoot-walk', 16)):
            atlas = np.asarray(Image.open(ROOT / f'web/assets/hero-2d-{name}.webp').convert('RGBA'))
            for n in range(count):
                image = atlas[(n // 4)*320:(n // 4+1)*320, (n % 4)*256:(n % 4+1)*256]
                # Dark barrel pixels at two heights. The direction of fire is
                # x=128, the centre of the sprite and the gameplay projectile.
                centers = []
                for y in (20, 30):
                    line = image[y, 118:139]
                    xs = np.flatnonzero((line[:, 3] > 100) & (line[:, :3].max(axis=1) < 125)) + 118
                    self.assertGreater(len(xs), 0, (name, n, y))
                    centers.append(float(np.median(xs)))
                self.assertLessEqual(abs(centers[0] - centers[1]), 2, (name, n, centers))
                self.assertLessEqual(abs(sum(centers) / 2 - 128), 2, (name, n, centers))
                self.assertTrue((image[304, :, 3] > 40).any(), (name, n, 'floor'))


if __name__ == '__main__':
    unittest.main()
