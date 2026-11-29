"""Provenance and runtime checks for the arena.ai held-gun player."""
import base64
import gzip
import hashlib
import json
from pathlib import Path
import re
import struct
import sys
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from model_assets import MODEL_ARCHIVE, embedded_script


def read_glb(raw):
    magic, version, length = struct.unpack_from('<4sII', raw)
    assert magic == b'glTF' and version == 2 and length == len(raw)
    jlen, jtype = struct.unpack_from('<I4s', raw, 12)
    assert jtype == b'JSON'
    return json.loads(raw[20:20 + jlen]), raw[20 + jlen + 8:]


class ArenaPlayerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.compressed = (ROOT / 'web' / MODEL_ARCHIVE).read_bytes()
        cls.runtime = gzip.decompress(cls.compressed)
        cls.document, cls.binary = read_glb(cls.runtime)

    def test_rig_clips_and_mobile_geometry(self):
        d = self.document
        self.assertEqual(len(d['meshes']), 1)
        primitive = d['meshes'][0]['primitives'][0]
        attrs = primitive['attributes']
        self.assertEqual(set(attrs), {'POSITION', 'NORMAL', 'TEXCOORD_0',
                                      'JOINTS_0', 'WEIGHTS_0'})
        self.assertLessEqual(d['accessors'][attrs['POSITION']]['count'], 200000)
        triangles = d['accessors'][primitive['indices']]['count'] // 3
        self.assertLessEqual(triangles, 200000)
        self.assertEqual(len(d['skins'][0]['joints']), 41)
        names = sorted(a['name'] for a in d['animations'])
        self.assertEqual(names, ['Idle', 'Walk', 'Walk_Left', 'Walk_Right'])
        for animation in d['animations']:
            duration = max(d['accessors'][s['input']]['max'][0]
                           for s in animation['samplers'])
            self.assertGreater(duration, 1)
        self.assertEqual(len(d['images']), 2)
        for image in d['images']:
            view = d['bufferViews'][image['bufferView']]
            start = view.get('byteOffset', 0)
            data = self.binary[start:start + view['byteLength']]
            self.assertEqual(data[:8], b'\x89PNG\r\n\x1a\n')
            self.assertEqual(struct.unpack_from('>II', data, 16), (2048, 2048))

    def test_skin_weights_are_normalized_four_influence(self):
        d = self.document
        attrs = d['meshes'][0]['primitives'][0]['attributes']
        accessor = d['accessors'][attrs['WEIGHTS_0']]
        view = d['bufferViews'][accessor['bufferView']]
        base = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        for index in range(0, accessor['count'], 311):
            weights = struct.unpack_from('<4f', self.binary, base + 16 * index)
            self.assertAlmostEqual(sum(weights), 1, places=4)

    def test_descriptor_and_fallback_assets(self):
        script = embedded_script(ROOT / 'web')
        encoded = re.search(rb'gzipBase64:"([A-Za-z0-9+/=]+)"', script)
        self.assertIsNotNone(encoded)
        self.assertEqual(base64.b64decode(encoded[1]), self.compressed)
        self.assertNotIn(b'url:', script)
        html = (ROOT / 'web/index.html').read_text(encoding='utf-8')
        for name in ('idle', 'left', 'right', 'shoot'):
            self.assertIn(f'id="walking-{name}"', html)
        for name, size in (('idle', (320, 320)), ('shoot', (2560, 320)),
                           ('left', (1920, 1280)), ('right', (1920, 1280))):
            image = (ROOT / f'web/assets/walking-{name}.webp').read_bytes()
            self.assertEqual(image[:4], b'RIFF')
            self.assertEqual(image[8:12], b'WEBP')

    def test_runtime_shoot_timing(self):
        source = (ROOT / 'web/walking-player.js').read_text(encoding='utf-8')
        self.assertIn('SHOOT_TIME = .15', source)
        self.assertIn("kind = shooting ? 'shoot'", source)
        model = (ROOT / 'web/walking-model.js').read_text(encoding='utf-8')
        self.assertIn("const CLIPS = ['Idle', 'Walk', 'Walk_Left', 'Walk_Right']", model)
        self.assertIn('GUN_ARM = 1.4', model)
        game = (ROOT / 'web/game.js').read_text(encoding='utf-8')
        self.assertIn('player.shoot=SHOOT_TIME', game)
        self.assertIn('if(player.shoot>0)', game)

    def test_archive_size(self):
        self.assertLess(len(self.compressed), 16000000)


if __name__ == '__main__':
    unittest.main()
