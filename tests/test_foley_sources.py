"""Keep the checked-in foley bank reproducible without retired recordings."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class FoleySourcesTest(unittest.TestCase):
    def test_bank_rebuilds_without_unused_synthetic_cue_recordings(self):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp)
            (work / 'tools').mkdir()
            (work / 'web').mkdir()
            shutil.copy(ROOT / 'tools/build_foley.py', work / 'tools')
            shutil.copytree(ROOT / 'art/audio-sources', work / 'art/audio-sources')
            # These entries are now made by the generator rather than by
            # requiring obsolete audio files merely to name the cues.
            for name in ('engine.wav', 'reload.ogg', 'start.ogg', 'wood.ogg'):
                (work / 'art/audio-sources' / name).unlink(missing_ok=True)
            subprocess.run([sys.executable, str(work / 'tools/build_foley.py')],
                           check=True, capture_output=True, text=True)
            self.assertEqual((work / 'web/sample-bank.js').read_bytes(),
                             (ROOT / 'web/sample-bank.js').read_bytes())


if __name__ == '__main__':
    unittest.main()
