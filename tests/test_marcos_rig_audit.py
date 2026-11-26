"""Tests for the optional, non-shipping Marco rig diagnostic.

NumPy and SciPy are optional for the game itself. To also run the original-GLB
integration test, set MARCOS_HERO_GLB to the exact original LFS object.
"""

import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
HAS_DEPS = importlib.util.find_spec('numpy') is not None and importlib.util.find_spec('scipy') is not None
if HAS_DEPS:
    import numpy as np
    from tools import audit_marcos_rig as audit


@unittest.skipUnless(HAS_DEPS, 'the optional rig diagnostic requires NumPy and SciPy')
class RigAuditTests(unittest.TestCase):
    def test_quaternion_shortest_arc_and_channel_interpolation(self):
        a = np.array([0., 0., 0., 1.])
        b = np.array([0., 0., 3 ** .5 / 2, .5])
        expected = np.array([0., 0., .5, 3 ** .5 / 2])
        np.testing.assert_allclose(audit.slerp(a, b, .5), expected, atol=1e-12)
        np.testing.assert_allclose(audit.slerp(a, -b, .5), expected, atol=1e-12)
        times = np.array([0., 1., 2.])
        values = np.array([[0., 0., 0.], [1., 2., 3.], [3., 4., 5.]])
        np.testing.assert_allclose(audit.interpolate(times, values, .25, 'translation', 'LINEAR'), [.25, .5, .75])
        np.testing.assert_array_equal(audit.interpolate(times, values, 1.5, 'translation', 'STEP'), values[1])
        np.testing.assert_array_equal(audit.interpolate(times, values, -1, 'translation', 'LINEAR'), values[0])
        np.testing.assert_array_equal(audit.interpolate(times, values, 3, 'translation', 'LINEAR'), values[-1])
        with self.assertRaises(ValueError):
            audit.interpolate(times, values, .5, 'translation', 'CUBICSPLINE')

    def test_four_influence_skinning(self):
        positions = np.array([[1., 0., 0.], [0., 1., 0.]], dtype='f4')
        joints = np.array([[0, 1, 0, 0], [1, 0, 0, 0]], dtype='u1')
        weights = np.array([[.25, .75, 0, 0], [1, 0, 0, 0]], dtype='f4')
        matrices = np.tile(np.eye(4), (2, 1, 1))
        matrices[1, :3, 3] = [0, 2, 0]
        result = audit.skin_positions(positions, joints, weights, matrices)
        np.testing.assert_allclose(result, [[1, 1.5, 0], [0, 3, 0]], atol=1e-7)

    def test_position_welded_closed_tetrahedron(self):
        points = np.array([[0., 0., 0.], [1., 0., 0.], [0., 1., 0.],
                           [0., 0., 1.], [0., 0., 0.]], dtype='f4')
        triangles = np.array([[0, 1, 2], [4, 3, 1], [0, 2, 3], [1, 3, 2]], dtype='u4')
        info, first, inverse = audit.surface_stats(points, points.copy(), triangles)
        self.assertEqual(info['welded_positions'], 4)
        self.assertEqual(info['triangles'], 4)
        self.assertEqual(info['unique_edges'], 6)
        self.assertEqual(info['edge_face_incidence_counts'], {'2': 6})
        self.assertEqual(info['connected_components'], 1)
        self.assertEqual(info['idle_twice_area_at_most_1e-10'], 0)
        self.assertEqual(info['max_idle_weld_coordinate_residual'], 0)
        self.assertEqual(inverse[0], inverse[4])
        self.assertEqual(len(first), 4)

    def test_rejects_lfs_pointer_without_modifying_it(self):
        with tempfile.TemporaryDirectory() as directory:
            pointer = Path(directory) / 'model.glb'
            data = b'version https://git-lfs.github.com/spec/v1\n'
            pointer.write_bytes(data)
            with self.assertRaisesRegex(ValueError, 'verified original GLB'):
                audit.OriginalGLB(pointer)
            self.assertEqual(pointer.read_bytes(), data)

    @unittest.skipUnless(os.environ.get('MARCOS_HERO_GLB'), 'set MARCOS_HERO_GLB for the original-model integration test')
    def test_original_glb_report_and_output(self):
        model = Path(os.environ['MARCOS_HERO_GLB'])
        self.assertEqual(audit.file_sha256(model), audit.MODEL_SHA256)
        with tempfile.TemporaryDirectory() as directory:
            command = [sys.executable, str(ROOT / 'tools/audit_marcos_rig.py'), str(model), '--work-dir', directory]
            result = subprocess.run(command, check=True, capture_output=True, text=True, cwd=ROOT)
            report = json.loads(result.stdout)
            self.assertEqual(report, json.loads((Path(directory) / 'report.json').read_text()))
            self.assertEqual(report['model_sha256'], audit.MODEL_SHA256)
            self.assertEqual(report['idle_time_seconds'], .11)
            self.assertEqual(report['mesh_vertex_records'], 1499130)
            self.assertEqual(report['joint_count'], 41)
            surface = report['position_welded_surface']
            self.assertEqual(surface['welded_positions'], 249783)
            self.assertEqual(surface['triangles'], 499810)
            self.assertEqual(surface['unique_edges'], 749715)
            self.assertEqual(surface['edge_face_incidence_counts'], {'2': 749715})
            self.assertEqual(surface['connected_components'], 1)
            self.assertEqual(surface['max_idle_weld_coordinate_residual'], 0)
            self.assertEqual(surface['idle_twice_area_at_most_1e-10'], 0)
            origins = report['bone_origins_in_mesh_coordinates']
            np.testing.assert_allclose(origins['LeftHand'], [.6211543, 1.2312173, .0295578], atol=2e-6)
            np.testing.assert_allclose(origins['RightHand'], [-.6121697, 1.2377784, .0209504], atol=2e-6)
            overlay_path = os.environ.get('MARCOS_RIG_OVERLAY_BONES')
            if overlay_path:
                overlay = json.loads(Path(overlay_path).read_text(encoding='utf-8'))
                self.assertIn(overlay['model_sha256'], {
                    audit.MODEL_SHA256, '31d7b0c1ef8c8b4c14c07a6b5cf27150d280727641269a754483c5b084d62488',
                })
                self.assertEqual(overlay['idle_time_seconds'], .11)
                self.assertEqual(set(overlay['bone_origins_in_mesh_coordinates']), set(origins))
                for name, position in origins.items():
                    np.testing.assert_allclose(overlay['bone_origins_in_mesh_coordinates'][name], position, atol=2e-6)
            self.assertGreater(origins['LeftHand'][0], report['posed_mesh_bounds']['max'][0])
            self.assertLess(origins['RightHand'][0], report['posed_mesh_bounds']['min'][0])
            sample = report['rear_upper_torso_box']['hand_influences']
            self.assertEqual(sample['LeftHand']['rear_sample_vertices_weight_above_0.5'], 8293)
            self.assertEqual(sample['RightHand']['rear_sample_vertices_weight_above_0.5'], 28870)
            self.assertEqual(np.load(Path(directory) / 'idle-positions.npy').shape, (1499130, 3))
            with np.load(Path(directory) / 'weld-map.npz') as weld:
                self.assertEqual(weld['first'].shape, (249783,))
                self.assertEqual(weld['inverse'].shape, (1499130,))
        self.assertEqual(audit.file_sha256(model), audit.MODEL_SHA256)


if __name__ == '__main__':
    unittest.main()
