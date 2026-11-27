"""Provenance and rig checks for the user's selected walking GLB."""
import base64
import copy
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_walking_model import ORIGINAL_SHA256, ORIGINAL_SIZE, make_runtime_glb, unpack_glb
from model_assets import MODEL_ARCHIVE, embedded_script

COMMIT = 'db171ca929fb1c343909cc30116ffb659882294e'
SOURCE = f'{COMMIT}:marcos simple walking.glb'


def view_bytes(document, binary, index):
    view = document['bufferViews'][index]
    start = view.get('byteOffset', 0)
    return binary[start:start + view['byteLength']].tobytes()


class WalkingModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.compressed = (ROOT / 'web' / MODEL_ARCHIVE).read_bytes()
        cls.runtime = gzip.decompress(cls.compressed)
        cls.document, cls.binary = unpack_glb(cls.runtime)

    def test_runtime_rig_and_animation_are_the_selected_model(self):
        d = self.document
        self.assertEqual(len(d['meshes']), 1)
        attributes = d['meshes'][0]['primitives'][0]['attributes']
        self.assertTrue({'POSITION', 'JOINTS_0', 'JOINTS_1', 'WEIGHTS_0', 'WEIGHTS_1'} <= set(attributes))
        self.assertEqual(d['accessors'][attributes['POSITION']]['count'], 308048)
        self.assertEqual(len(d['skins'][0]['joints']), 41)
        self.assertEqual(len(d['animations']), 1)
        self.assertEqual(len(d['animations'][0]['channels']), 123)
        image = view_bytes(d, self.binary, d['images'][0]['bufferView'])
        self.assertEqual(image[:8], b'\x89PNG\r\n\x1a\n')
        self.assertEqual(struct.unpack_from('>II', image, 16), (2048, 2048))
        self.assertEqual(hashlib.sha256(self.runtime).hexdigest(),
                         '46af97609c92367fc878ae3eb5b189803cc0c164b625749897b506143d654ba8')

    def test_weights_include_important_second_set_and_sum_to_one(self):
        d = self.document
        a = d['meshes'][0]['primitives'][0]['attributes']
        def weights(name, index):
            accessor = d['accessors'][a[name]]
            view = d['bufferViews'][accessor['bufferView']]
            offset = view.get('byteOffset', 0) + accessor.get('byteOffset', 0) + 16 * index
            return struct.unpack_from('<4f', self.binary, offset)
        second_weights = []
        for index in range(0, 308048, 97):
            first, second = weights('WEIGHTS_0', index), weights('WEIGHTS_1', index)
            self.assertAlmostEqual(sum(first) + sum(second), 1, places=5)
            second_weights.append(sum(second))
        self.assertGreater(max(second_weights), .1, 'the second weight set is not optional')
        self.assertGreater(sum(value > .001 for value in second_weights), 100)
        loader = (ROOT / 'web/GLTFLoader.js').read_text()
        shader = (ROOT / 'web/walking-skin.js').read_text()
        self.assertIn('! mesh.geometry.attributes.weights_1', loader)
        for component in 'xyzw':
            self.assertIn(f'skinVertex * weights_1.{component}', shader)
            self.assertIn(f'weights_1.{component} * boneMat', shader)

    def test_offline_descriptor_embeds_exact_archive_without_url(self):
        script = embedded_script(ROOT / 'web')
        encoded = re.search(rb'gzipBase64:"([A-Za-z0-9+/=]+)"', script)
        self.assertIsNotNone(encoded)
        self.assertEqual(base64.b64decode(encoded[1]), self.compressed)
        self.assertNotIn(b'url:', script)

    def test_wrong_source_is_rejected_without_optional_image_dependency(self):
        with self.assertRaisesRegex(ValueError, 'not the selected original'):
            make_runtime_glb(b'version https://git-lfs.github.com/spec/v1\n')

    def test_runtime_preserves_all_original_non_texture_buffer_views(self):
        found = subprocess.run(['git', 'cat-file', '-e', SOURCE], cwd=ROOT, capture_output=True)
        if found.returncode:
            self.skipTest('Fetch origin/main to make the original model available to Git')
        raw = subprocess.run(['git', 'show', SOURCE], cwd=ROOT, capture_output=True, check=True).stdout
        self.assertEqual(len(raw), ORIGINAL_SIZE)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), ORIGINAL_SHA256)
        original, source_binary = unpack_glb(raw)
        runtime = self.document
        self.assertEqual(len(original['bufferViews']), len(runtime['bufferViews']))
        image_view = original['images'][0]['bufferView']
        for index in range(len(original['bufferViews'])):
            if index != image_view:
                with self.subTest(buffer_view=index):
                    self.assertEqual(view_bytes(original, source_binary, index),
                                     view_bytes(runtime, self.binary, index))
        # Offsets and image length necessarily change; every other JSON property
        # (including all accessors, nodes and animation targets) must be identical.
        source_json, result_json = copy.deepcopy(original), copy.deepcopy(runtime)
        for document in (source_json, result_json):
            document['buffers'][0].pop('byteLength')
            for i, view in enumerate(document['bufferViews']):
                view.pop('byteOffset', None)
                if i == image_view:
                    view.pop('byteLength')
        self.assertEqual(source_json, result_json)


if __name__ == '__main__':
    unittest.main()
