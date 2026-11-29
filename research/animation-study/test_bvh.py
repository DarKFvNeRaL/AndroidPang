"""Small analytical checks for the BVH reference reader; no game files used."""
import tempfile
import unittest
from pathlib import Path

import numpy as np

from bvh import read_bvh, joint_positions


class BvhTransformTests(unittest.TestCase):
    def test_intrinsic_channel_order_and_nested_offsets(self):
        # The root applies Z then X in the file's order.  A child offset along Y
        # first rotates onto +Z around X and remains there under the Z turn.
        bvh = '''HIERARCHY
ROOT Root
{
 OFFSET 1 2 3
 CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation
 JOINT Child
 {
  OFFSET 0 1 0
  CHANNELS 3 Zrotation Xrotation Yrotation
  End Site
  {
   OFFSET 1 0 0
  }
 }
}
MOTION
Frames: 1
Frame Time: 0.01
10 20 30 90 90 0 0 0 0
'''
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'transform.bvh'
            path.write_text(bvh, encoding='utf-8')
            joints, frames, dt = read_bvh(path)
        positions = joint_positions(joints, frames)
        np.testing.assert_allclose(positions['Root'][0], [11, 22, 33], atol=1e-7)
        np.testing.assert_allclose(positions['Child'][0], [11, 22, 34], atol=1e-7)
        np.testing.assert_allclose(positions['Child_end'][0], [11, 23, 34], atol=1e-7)
        self.assertEqual(dt, .01)

    def test_real_sample_excludes_synthetic_frame_and_preserves_bone_lengths(self):
        path = Path(__file__).parent / 'mocap' / '07_01.bvh'
        joints, values, dt = read_bvh(path)
        p = joint_positions(joints, values)
        self.assertEqual(len(values), 317)
        self.assertAlmostEqual(dt, .0083333, places=7)
        self.assertTrue(np.isfinite(values[1:]).all())
        for hip, knee, foot in [('LeftUpLeg', 'LeftLeg', 'LeftFoot'),
                                ('RightUpLeg', 'RightLeg', 'RightFoot')]:
            for a, b in [(hip, knee), (knee, foot)]:
                lengths = np.linalg.norm(p[a][1:] - p[b][1:], axis=1)
                self.assertLess(np.ptp(lengths), 1e-8)


if __name__ == '__main__':
    unittest.main()
