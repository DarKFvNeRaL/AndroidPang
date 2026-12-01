"""Check v1's public certificate and the safety of the v2-only signer."""
import contextlib
import hashlib
import io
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
    def test_refuses_to_overwrite_version_one(self):
        root = Path(__file__).resolve().parents[1]
        for name in ('PopAttack-energy-gull-ladder-match-test.apk',
                     'PopAttack-energy-gull-ladder-match-test-browser.zip'):
            with self.subTest(name=name), self.assertRaisesRegex(SystemExit, 'protected version 1'):
                # The guard runs before reading the input or the signing key.
                sign_apkv2.sign('missing-input', root / name, 'key', 'cert')

    def test_version_one_signature_matches_public_certificate(self):
        root = Path(__file__).resolve().parents[1]
        cert = root / 'android/version1-cert.der'  # Public certificate only; never the private key.
        self.assertEqual(hashlib.sha256(cert.read_bytes()).hexdigest(),
                         '78fb04883e76e13daae37b06641e9ee7d586d9b700af7d8fa71ea7b70f853cbc')
        with contextlib.redirect_stdout(io.StringIO()):
            sign_apkv2.verify(root / 'PopAttack-energy-gull-ladder-match-test.apk', cert)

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
