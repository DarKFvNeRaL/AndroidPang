"""Check the v2-only signer does not advertise a nonexistent v3 signature."""
import struct
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools import sign_apkv2


def take(data, offset=0):
    length = struct.unpack_from('<I', data, offset)[0]
    end = offset + 4 + length
    return data[offset + 4:end], end


class V2SignerTest(unittest.TestCase):
    def test_refuses_to_overwrite_protected_originals(self):
        root = Path(__file__).resolve().parents[1]
        for name in ('Pop-Panic.apk', 'PopAttack-test.apk', 'popattack4k.apk',
                     'PopAttack-no-player.apk', 'PopAttack-walking-model.apk',
                     'PopAttack-marcos-static.apk', 'PopAttack-marcos-animated.apk',
                     'PopAttack-arena-player.apk', 'PopAttack-2d-character-v4.apk',
                     'PopAttack-energy-character-WIP.apk',
                     'PopAttack-energy-1080p-performance-test.apk',
                     'PopAttack-energy-directional-beams-test.apk',
                     'PopAttack-energy-motion-revisions-test.apk',
                     'PopAttack-energy-matched-walk-test.apk',
                     'PopAttack-energy-gull-ladder-match-test.apk'):
            with self.subTest(name=name), self.assertRaisesRegex(SystemExit, 'protected backup'):
                # Guard is checked before reading or signing the input.
                sign_apkv2.sign('missing-input', root / name, 'key', 'cert')

    def test_v2_only_has_no_stripping_protection_attribute(self):
        signed_messages = []
        with patch.object(sign_apkv2, 'rsa_subject_public_key_info', return_value=b'public-key'):
            block = sign_apkv2.build_v2_block(
                b'digest', b'certificate', lambda message: signed_messages.append(message) or b'signature'
            )
        signers, end = take(block)
        self.assertEqual(end, len(block))
        signer, end = take(signers)
        self.assertEqual(end, len(signers))
        signed, offset = take(signer)
        self.assertEqual(signed_messages, [signed])
        _, offset = take(signed)  # digests
        _, offset = take(signed, offset)  # certificates
        attributes, offset = take(signed, offset)
        self.assertEqual(offset, len(signed))
        self.assertEqual(attributes, b'')


if __name__ == '__main__':
    unittest.main()
