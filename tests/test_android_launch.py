"""Exercise the Android smoke-test CLI without installing anything on a device."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'tests/android-launch.sh'


class AndroidLaunchScriptTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.work = Path(self.temp.name)
        self.log = self.work / 'adb.log'
        adb = self.work / 'adb'
        adb.write_text('#!/usr/bin/env bash\nprintf "<%s>\\n" "$@" >> "$FAKE_ADB_LOG"\n'
                       'if [[ "$1 $2" == "shell cat" ]]; then echo "START GAME"; fi\n')
        adb.chmod(0o755)
        sleep = self.work / 'sleep'
        sleep.write_text('#!/usr/bin/env bash\nexit 0\n')
        sleep.chmod(0o755)
        self.env = dict(os.environ, PATH=str(self.work) + os.pathsep + os.environ['PATH'],
                        FAKE_ADB_LOG=str(self.log))

    def run_script(self, *args):
        return subprocess.run(['bash', str(SCRIPT), *map(str, args)], cwd=self.work,
                              env=self.env, text=True, capture_output=True, timeout=10)

    def test_default_uses_tracked_apk_independent_of_working_directory(self):
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('Native launch reached the game title.', result.stdout)
        self.assertIn(f'<{ROOT / "PopAttack-energy-gull-ladder-match-test.apk"}>', self.log.read_text())
        self.assertIn('<-r>', self.log.read_text())

    def test_explicit_apk_with_spaces_is_passed_as_one_argument(self):
        apk = self.work / 'signed test.apk'
        apk.write_bytes(b'fixture')
        result = self.run_script(apk)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(f'<{apk}>', self.log.read_text())

    def test_missing_apk_fails_before_adb(self):
        result = self.run_script(self.work / 'absent.apk')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('APK not found:', result.stderr)
        self.assertFalse(self.log.exists())


if __name__ == '__main__':
    unittest.main()
