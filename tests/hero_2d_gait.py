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


def projected_foot(hip, foot, stretch, angle, offset):
    dx, dy = foot[0] - hip[0], (foot[1] - hip[1]) * stretch
    return hip[0] + offset + dx * math.cos(angle) - dy * math.sin(angle)


class HeroGaitTest(unittest.TestCase):
    def test_equal_opposing_foot_travel_on_every_frame(self):
        for rig in (hero.WALK_RIG, hero.SHOOT_RIG):
            hip_l, hip_r, foot_l, foot_r = rig
            stretch = (foot_l[1] - hip_l[1]) / (foot_r[1] - hip_r[1])
            offsets = (300 - hip_l[0], 300 - hip_r[0])
            center = (foot_l[0] + offsets[0] + foot_r[0] + offsets[1]) / 2
            rests = (
                hero.balanced_angle(hip_l, foot_l, 1, 0, center - foot_l[0] - offsets[0]),
                hero.balanced_angle(hip_r, foot_r, stretch, 0, center - foot_r[0] - offsets[1]),
            )
            for frame in range(16):
                displacement = hero.STRIDE * math.sin(2 * math.pi * frame / 16)
                left = hero.balanced_angle(hip_l, foot_l, 1, rests[0], displacement)
                right = hero.balanced_angle(hip_r, foot_r, stretch, rests[1], -displacement)
                self.assertAlmostEqual(projected_foot(hip_l, foot_l, 1, left, offsets[0]), center + displacement, places=6)
                self.assertAlmostEqual(projected_foot(hip_r, foot_r, stretch, right, offsets[1]), center - displacement, places=6)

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
