"""The current title-art baker keeps its historical launcher geometry locally."""
import hashlib
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
try:
    from PIL import Image
    import title_launcher
except ImportError:
    Image = None


@unittest.skipIf(Image is None, 'title baking requires Pillow and NumPy')
class TitleLauncherTest(unittest.TestCase):
    def test_local_geometry_and_renderer_work_without_legacy_game_script(self):
        data = (ROOT / 'tools/title-launcher-faces.json').read_bytes()
        self.assertEqual(hashlib.sha256(data).hexdigest(),
                         'c316845264cef01440a64ccbd8913ee17ab8a0e4207679a01de454a3665e9115')
        self.assertEqual(len(json.loads(data)), 400)
        portrait = Image.new('RGBA', (512, 512), (64, 80, 100, 255))
        result = title_launcher.sling_launcher(portrait, ROOT)
        self.assertEqual(result.getpixel((500, 500))[3], 0)  # old bag matte
        self.assertGreater(len(result.getcolors(maxcolors=512 * 512)), 1)


if __name__ == '__main__':
    unittest.main()
