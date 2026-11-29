"""Focused numerical checks for the separate, review-only animation rig."""
import json
import math
import unittest

import numpy as np
from PIL import Image

import build_preview_assets as rig


class PreviewRigTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = rig.make_inputs()
        cls.positions = cls.data['positions']
        cls.distance = (cls.positions['Hips'][rig.END, 2] -
                        cls.positions['Hips'][rig.BEGIN, 2])
        cls.unit = rig.CELL_SCALE * rig.DRAW_HEIGHT / rig.CELL[1]
        cls.stride = cls.distance * rig.HORIZONTAL_SCALE * cls.unit

    def test_uses_the_real_game_speeds_without_editing_them(self):
        game = (rig.ROOT / 'web/game.js').read_text()
        ladders = (rig.ROOT / 'web/bricks.js').read_text()
        self.assertRegex(game, r'playerBaseSpeed=123\.2,\s*playerBoostSpeed=154')
        self.assertRegex(ladders, r'const speed=98\*')
        self.assertRegex(ladders, r'rungPitch=10')
        self.assertEqual(rig.BASE_SPEED, 123.2)
        self.assertEqual(rig.CLIMB_SPEED, 98)
        self.assertAlmostEqual(self.stride, 49.776178, places=5)
        self.assertAlmostEqual(self.stride / rig.BASE_SPEED, .40403, places=4)

    def test_pose_is_periodic_and_flat_contacts_are_world_fixed(self):
        for side in ('Left', 'Right'):
            np.testing.assert_allclose(rig.foot_pose(self.positions, side, 0),
                                       rig.foot_pose(self.positions, side, 1), atol=1e-9)
        for side, first, last in [('Left', 70, 115), ('Right', 140, 165)]:
            phases = (np.arange(first, last + 1) - rig.BEGIN) / (rig.END - rig.BEGIN)
            world_positions = []
            for t in phases:
                x, angle, lift, pin = rig.foot_pose(self.positions, side, t)
                self.assertAlmostEqual(pin, 1)
                self.assertAlmostEqual(angle, 0)
                self.assertAlmostEqual(lift, 0)
                world_positions.append(x * self.unit + self.stride * t)
            self.assertLess(np.ptp(world_positions), 1e-10)

    def test_discrete_atlas_has_a_subframe_contact_correction(self):
        # The viewer draws a sampled atlas frame and offsets the legs by the
        # fractional distance travelled since that sample during flat support.
        for side, first, last in [('Left', 70, 115), ('Right', 140, 165)]:
            result = []
            for t in np.linspace(0, 1, 2000, endpoint=False):
                frame = math.floor(t * rig.FRAME_COUNT)
                sampled = frame / rig.FRAME_COUNT
                raw_frame = rig.BEGIN + sampled * (rig.END - rig.BEGIN)
                if not first <= raw_frame <= last:
                    continue
                x, _, _, pin = rig.foot_pose(self.positions, side, sampled)
                self.assertAlmostEqual(pin, 1)
                world = t * self.stride + x * self.unit - (t - sampled) * self.stride
                result.append(world)
            self.assertGreater(len(result), 10)
            self.assertLess(np.ptp(result), 1e-10)

    def test_one_shoe_on_ground_and_both_ankles_reachable(self):
        for t in np.linspace(0, 1, 100, endpoint=False):
            hip_y, targets = rig.gait_config(t, 1, self.data)
            gaps = []
            for target, dx in zip(targets, (-8, 8)):
                ankle, angle = target[0], target[1]
                off = self.data['offsets']
                bottom = np.max(np.sin(angle) * off[:, 0] + np.cos(angle) * off[:, 1])
                gaps.append(rig.SOURCE_GROUND - (ankle[1] + bottom))
                length = np.linalg.norm(ankle - np.array([300 + dx, hip_y]))
                self.assertLessEqual(length, 484.000001)
            self.assertGreaterEqual(min(gaps), -1e-9)
            self.assertAlmostEqual(min(gaps), 0, places=8)

    def test_hip_anticipation_keeps_targets_reachable_and_avoids_sharp_bob(self):
        meta = json.loads((rig.OUT / 'metadata.json').read_text())
        for gait in meta['gaits']:
            heights = np.asarray(gait['hipOffsets']) * rig.DRAW_HEIGHT / rig.CELL[1]
            max_step = np.max(np.abs(np.roll(heights, -1) - heights))
            self.assertLessEqual(max_step, .501, gait['file'])
        raw = [rig.gait_config(i / rig.FRAME_COUNT, 1, self.data)[0]
               for i in range(rig.FRAME_COUNT)]
        smoothed = rig.smooth_hips(raw)
        self.assertTrue(all(after + 1e-9 >= before for before, after in zip(raw, smoothed)))
        bound = 24 / self.unit / rig.FRAME_COUNT
        self.assertLessEqual(max(abs(smoothed[(i + 1) % len(smoothed)] - smoothed[i])
                                 for i in range(len(smoothed))), bound + 1e-8)

    def test_leg_atlases_are_cropped_for_mobile_memory(self):
        meta = json.loads((rig.OUT / 'metadata.json').read_text())
        self.assertEqual(meta['gaitCrop'], list(rig.GAIT_CROP))
        self.assertEqual(len(meta['gaits']), 10)
        width = (rig.GAIT_CROP[2] - rig.GAIT_CROP[0]) * rig.COLUMNS
        rows = math.ceil(rig.FRAME_COUNT / rig.COLUMNS)
        height = (rig.GAIT_CROP[3] - rig.GAIT_CROP[1]) * rows
        for gait in meta['gaits']:
            with Image.open(rig.OUT / gait['file']) as atlas:
                self.assertEqual(atlas.size, (width, height))

    def test_ladder_support_follows_actual_rung_pitch(self):
        amplitude = (rig.RUNG_PITCH / 2) / self.unit
        heights = []
        for t in np.linspace(0, .5, 31):
            ankle_y = 1155 + amplitude * rig.climb_wave(t)
            local_bottom = (ankle_y + 256 - rig.SOURCE_GROUND) * self.unit
            heights.append(-t * 2 * rig.RUNG_PITCH + local_bottom)
        self.assertLess(np.ptp(heights), 1e-9)


if __name__ == '__main__':
    unittest.main()
