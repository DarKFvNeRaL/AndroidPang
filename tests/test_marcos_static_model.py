"""Validate the selected static GLB, its 2K textures and restored title art."""
import base64
import copy
import gzip
import hashlib
import re
import struct
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from build_marcos_static_model import ORIGINAL_SHA256, ORIGINAL_SIZE, make_runtime_glb, unpack_glb
from model_assets import MODEL_ARCHIVE, embedded_script

SOURCE = '62b41a7:marcos3dwithgun.glb'  # identical bytes to the requested LFS object


def view_bytes(document, binary, index):
    view = document['bufferViews'][index]
    start = view.get('byteOffset', 0)
    return binary[start:start + view['byteLength']].tobytes()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def png_size(data):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('not PNG')
    return struct.unpack_from('>II', data, 16)


class StaticModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.compressed = (ROOT / 'web/assets/marcos-static.glb.gz').read_bytes()
        cls.runtime = gzip.decompress(cls.compressed)
        cls.document, cls.binary = unpack_glb(cls.runtime)

    def test_selected_static_model_and_both_2k_textures(self):
        d = self.document
        self.assertEqual(sha(self.runtime), 'deb2401d610a95471813b201362848d998e62a75840c41a31e942c25352c8ecb')
        self.assertEqual(len(d['meshes']), 1)
        primitive = d['meshes'][0]['primitives'][0]
        self.assertEqual(d['accessors'][primitive['attributes']['POSITION']]['count'], 332139)
        self.assertEqual(d['accessors'][primitive['indices']]['count'], 1499430)
        self.assertFalse(d.get('skins'))
        self.assertFalse(d.get('animations'))
        self.assertEqual(len(d['images']), 2)
        for image in d['images']:
            self.assertEqual(png_size(view_bytes(d, self.binary, image['bufferView'])), (2048, 2048))
        pbr = d['materials'][0]['pbrMetallicRoughness']
        self.assertEqual(pbr['baseColorTexture']['index'], 0)
        self.assertEqual(pbr['metallicRoughnessTexture']['index'], 1)

    def test_offline_descriptor_embeds_exact_archive_without_url(self):
        if (ROOT / 'web' / MODEL_ARCHIVE).name != 'assets/marcos-static.glb.gz':
            self.skipTest('the shipped offline model is not the preserved static asset')
        script = embedded_script(ROOT / 'web')
        encoded = re.search(rb'gzipBase64:"([A-Za-z0-9+/=]+)"', script)
        self.assertIsNotNone(encoded)
        self.assertEqual(base64.b64decode(encoded[1]), (ROOT / 'web' / MODEL_ARCHIVE).read_bytes())
        self.assertEqual(sha(gzip.decompress(base64.b64decode(encoded[1]))),
                         '7381c7d6a5e199b8224cfe25345da68064c60effa4a07a76528f25f11a0afb1d')
        self.assertIn(b'POP_ATTACK_MARCOS_MODEL', script)
        self.assertNotIn(b'url:', script)

    def test_wrong_source_is_rejected_without_optional_image_dependency(self):
        with self.assertRaisesRegex(ValueError, 'not the selected original'):
            make_runtime_glb(b'version https://git-lfs.github.com/spec/v1\n')

    def test_runtime_preserves_original_metadata_and_non_texture_buffers(self):
        pointer = (ROOT / 'art/3dmarcosnoanimation.glb').read_bytes()
        if pointer.startswith(b'version https://git-lfs.github.com/spec/v1'):
            self.assertIn(ORIGINAL_SHA256.encode(), pointer)
            self.assertIn(str(ORIGINAL_SIZE).encode(), pointer)
        else:
            self.assertEqual(sha(pointer), ORIGINAL_SHA256)
        found = subprocess.run(['git', 'cat-file', '-e', SOURCE], cwd=ROOT, capture_output=True)
        if found.returncode:
            self.skipTest('Historical source blob unavailable in this clone')
        raw = subprocess.run(['git', 'show', SOURCE], cwd=ROOT, capture_output=True, check=True).stdout
        self.assertEqual((len(raw), sha(raw)), (ORIGINAL_SIZE, ORIGINAL_SHA256))
        original, source_binary = unpack_glb(raw)
        runtime = self.document
        self.assertEqual(len(original['bufferViews']), len(runtime['bufferViews']))
        image_views = {image['bufferView'] for image in original['images']}
        self.assertEqual(len(image_views), 2)
        for index in range(len(original['bufferViews'])):
            with self.subTest(buffer_view=index):
                before = view_bytes(original, source_binary, index)
                after = view_bytes(runtime, self.binary, index)
                if index in image_views:
                    self.assertEqual(png_size(before), (8192, 8192))
                    self.assertEqual(png_size(after), (2048, 2048))
                else:
                    self.assertEqual(before, after)
        # Only buffer offsets and texture lengths change; material, geometry,
        # mesh, nodes, accessors and all other JSON metadata must be identical.
        source_json, result_json = copy.deepcopy(original), copy.deepcopy(runtime)
        for document in (source_json, result_json):
            document['buffers'][0].pop('byteLength')
            for i, view in enumerate(document['bufferViews']):
                view.pop('byteOffset', None)
                if i in image_views:
                    view.pop('byteLength')
        self.assertEqual(source_json, result_json)

    def test_original_animated_title_hero_and_position(self):
        wave = (ROOT / 'web/assets/title-marcos-wave.webp').read_bytes()
        still = (ROOT / 'web/assets/title-marcos-still.webp').read_bytes()
        self.assertEqual(sha(wave), '21ae1c7d10663b48fe4c0eb3493e7178e45161c26c6681b3cfff09b1bc5a2179')
        self.assertEqual(sha(still), '0aa49f3d1846663302ad079091d64a36c43abc7fa238db2bf33c6a3723ef13e7')
        self.assertEqual(wave[:4], b'RIFF')
        self.assertEqual(wave[8:12], b'WEBP')
        frames = 0
        offset = 12
        while offset + 8 <= len(wave):
            kind, size = struct.unpack_from('<4sI', wave, offset)
            if kind == b'ANMF':
                frames += 1
            offset += 8 + size + (size & 1)
        self.assertEqual(frames, 64)
        current = (ROOT / 'web/style.css').read_text()
        historical = subprocess.run(['git', 'show', 'f7754d2:web/style.css'], cwd=ROOT,
                                    capture_output=True, text=True)
        if historical.returncode:
            self.skipTest('Historical title CSS unavailable in this clone')
        def title_rules(css):
            return css[css.index('.field[data-mode="ready"] .menu-mascot'):
                       css.index('#menu-music')]
        self.assertEqual(title_rules(current), title_rules(historical.stdout))


if __name__ == '__main__':
    unittest.main()
