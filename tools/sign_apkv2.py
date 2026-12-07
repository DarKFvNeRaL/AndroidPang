"""Sign an APK with APK Signature Scheme v2 using OpenSSL and cryptography.

This script signs a test build without pulling in the Android SDK. Keep the key
outside the repository; v2 alone is enough for anything with
`minSdkVersion` 24 or newer.

    python3 tools/sign_apkv2.py build/PopAttack-unsigned.apk build/PopAttack-test.apk \
        --key /secure/path/key.pem --cert /secure/path/cert.pem

For a disposable local smoke test, create a separate test key and certificate
outside the repository (it will not update an installation signed with v1):

    keydir=$(mktemp -d)
    openssl req -x509 -newkey rsa:2048 -nodes -keyout "$keydir/key.pem" \
        -out "$keydir/cert.pem" -days 30 -subj "/CN=PopAttack local smoke test"

`--verify --cert CERT` checks an existing APK instead of writing one. The v1
public certificate is android/version2-cert.der. It can verify, not sign. Never
commit any private key or keystore; a different signing key cannot update v1.
"""
import argparse
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

try:  # Support both `python tools/sign_apkv2.py` and package imports in tests.
    from .version2 import refuse_v2_output
except ImportError:
    from version2 import refuse_v2_output

APK_SIG_BLOCK_MAGIC = b'APK Sig Block 42'
V2_BLOCK_ID = 0x7109871a
EOCD_MAGIC = b'PK\x05\x06'


def find_eocd(blob):
    """Return (offset, central_directory_offset, cd_size) of the EOCD record.

    The record sits at the very end of the file (its own 22 bytes plus an
    optional trailing comment), which is the only way to find it reliably: the
    `PK\x05\x06` bytes also occur inside APK payloads.
    """
    for tail in range(0, min(65557, len(blob))):
        idx = len(blob) - 22 - tail
        if idx < 0:
            break
        if blob[idx:idx + 4] != EOCD_MAGIC:
            continue
        comment_len = struct.unpack('<H', blob[idx + 20:idx + 22])[0]
        if idx + 22 + comment_len == len(blob):
            cd_size, cd_off = struct.unpack('<II', blob[idx + 12:idx + 20])
            return idx, cd_off, cd_size
    raise SystemExit('not a zip: no end-of-central-directory record')


def existing_sig_block(blob, eocd_off):
    """Offset of the APK signing block if one is already there, else None.

    The block is not necessarily adjacent to the EOCD: zip tools may append a
    comment or extra data, so the magic sits at `cd_end + block_len` rather than
    `eocd - 16`.
    """
    magic = blob.rfind(APK_SIG_BLOCK_MAGIC, 0, eocd_off)
    if magic < 0:
        return None
    size = struct.unpack('<Q', blob[magic - 8:magic])[0]
    return magic + 16 - size - 8


def lp_items(items):
    """Serialize a sequence: uint32 total length, then each item length-prefixed.

    This is the one shape every container in the v2 block uses -- signers,
    digests, signatures, certificates and additional attributes.
    """
    body = b''.join(lp(item) for item in items)
    return lp(body)


def lp(value):
    return struct.pack('<I', len(value)) + value


def algorithm_and_digest(value):
    """One length-prefixed entry: algorithm ID plus its digest or signature.

    0x0103 = RSASSA-PKCS1-v1_5 with SHA-256, the usual choice for an RSA key.
    The entry is its own length-prefixed record so a sequence of them can carry
    several algorithms, which is what both `digests` and `signatures` are.
    """
    return lp(struct.pack('<I', 0x0103) + lp(value))


def entry(algorithm_id, payload):
    """A record of a typed sequence: `uint32 algorithm ID | lp(payload)`."""
    return struct.pack('<I', algorithm_id) + lp(payload)


def build_v2_block(digest_chunk, cert_der, sign):
    """Assemble the v2 pair value.

    Every container is `lp(lp(item))`: the outer `lp` is the container's own
    length, the inner one belongs to the item. That is what the platform and
    apksigtool both expect, so it is mirrored here rather than derived.

        pair value   = lp( lp(signer) )
        signer       = lp(signed data) + lp(signatures) + lp(public key)
        signed data  = digests | certificates | attributes (each self-sized)
        digests      = lp( lp( algo ID | lp(digest) ) )
        signatures   = lp( lp( algo ID | lp(signature) ) )
        certificates = lp( lp( DER certificate ) )
        attributes   = lp( lp( attr ID | lp(value) ) )
        public key   = lp( DER SubjectPublicKeyInfo )

    The signature covers the signed-data bytes, not the content digest.
    """
    digests = lp(lp(entry(0x0103, digest_chunk)))
    certs = lp(lp(cert_der))
    # This signer emits v2 only. Do not claim that a v3 signature exists:
    # Android's stripping-protection attribute is for APKs that actually have it.
    attrs = lp(b'')
    signed_data = digests + certs + attrs
    # v2 signatures are computed over the signed-data *bytes*, not over the
    # content digest.
    signatures = lp(lp(entry(0x0103, sign(signed_data))))
    signer = (lp(signed_data) + signatures
              + lp(rsa_subject_public_key_info(cert_der)))
    return lp(lp(signer))


def sign_digest(key_path, passphrase, data):
    """RSASSA-PKCS1-v1_5 / SHA-256 over `data`, via openssl dgst -sign.

    The payload and output are closed files in their own directory: on Windows
    an open NamedTemporaryFile cannot be written by openssl (or read back).
    """
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    password = passphrase.encode() if passphrase else None
    key = serialization.load_pem_private_key(Path(key_path).read_bytes(), password=password)
    return key.sign(data, padding.PKCS1v15(), hashes.SHA256())


def rsa_subject_public_key_info(cert_der):
    """DER SubjectPublicKeyInfo of a certificate.

    `openssl x509 -pubkey` only ever prints PEM in this version, so pull the
    key out with pyca/cryptography instead and export it as DER.
    """
    from cryptography import x509
    from cryptography.hazmat.primitives import serialization
    key = x509.load_der_x509_certificate(cert_der).public_key()
    return key.public_bytes(serialization.Encoding.DER,
                            serialization.PublicFormat.SubjectPublicKeyInfo)


def cert_to_der(cert_path):
    """The v2 block carries the first certificate, DER-encoded."""
    data = Path(cert_path).read_bytes()
    if b'-----BEGIN CERTIFICATE-----' in data:
        from cryptography import x509
        from cryptography.hazmat.primitives import serialization
        return x509.load_pem_x509_certificate(data).public_bytes(serialization.Encoding.DER)
    result = subprocess.run(['openssl', 'x509', '-in', str(cert_path), '-outform', 'DER'],
                            check=True, capture_output=True)
    return result.stdout


def sign(apk, out, key, cert, passphrase=''):
    root = Path(__file__).resolve().parents[1]
    destination = Path(out).resolve()
    refuse_v2_output(destination)
    # Never overwrite an existing root-level APK. Disposable test outputs under
    # build/ may be regenerated, but v1 is protected even if absent or linked.
    if destination.parent == root and destination.suffix.lower() == '.apk' and destination.exists():
        raise SystemExit('refusing to overwrite a protected existing APK')
    blob = Path(apk).read_bytes()
    eocd_off, cd_off, _ = find_eocd(blob)

    # v2 covers the bytes before the signing block, the central directory, and
    # the EOCD with its central-directory offset rewritten to point at the block.
    prev = existing_sig_block(blob, eocd_off)
    if prev is not None:
        raise SystemExit('input already has an APK signing block; start from the unsigned build')
    head = blob[:cd_off]

    # The ZIP64 form is not emitted by tools/package.py, so the 32-bit field is
    # enough; assert rather than silently produce a corrupt signature.
    if len(head) > 0xFFFFFFFF:
        raise SystemExit('APK is too large for the 32-bit v2 layout')

    # The digest covers the EOCD with its central-directory offset rewritten to
    # the signing block's own offset -- that is the value the final file carries.
    eocd = bytearray(blob[eocd_off:])
    struct.pack_into('<I', eocd, 16, cd_off)      # == block start, once inserted
    cd = blob[cd_off:eocd_off]

    digest_of_chunks = chunk_digest(head, cd, bytes(eocd))
    cert_der = cert_to_der(cert)
    value = build_v2_block(digest_of_chunks, cert_der,
                           lambda data: sign_digest(key, passphrase, data))

    # Assemble the block: pairs, then the size fields, then the magic.
    pairs_area = struct.pack('<QI', len(value) + 4, V2_BLOCK_ID) + value
    # The size field spans the pairs, this copy of the size field and the magic;
    # it does not count the leading size field itself. The verifier checks that
    # both copies match the block length minus 8.
    size = len(pairs_area) + 8 + 16
    block = struct.pack("<Q", size) + pairs_area + struct.pack("<Q", size) + APK_SIG_BLOCK_MAGIC

    eocd = bytearray(blob[eocd_off:])
    struct.pack_into('<I', eocd, 16, cd_off + len(block))
    Path(out).write_bytes(head + block + blob[cd_off:eocd_off] + bytes(eocd))
    print(f'wrote {out}  ({Path(out).stat().st_size} bytes, v2, RSASSA-PKCS1-v1_5/SHA-256)')


def chunk_digest(head, cd, eocd, chunk_size=1024 * 1024):
    """SHA-256 digest of the file split into 1 MiB chunks.

    Every chunk is hashed as `0xA5 || uint32 chunk length || chunk` and the
    chunk digests are then folded together as
    `0x5A || uint32 chunk count || concatenated chunk digests`.
    """
    import hashlib
    # The APK splits into three segments, chunked independently so a chunk never
    # straddles a boundary: everything before the signing block, the central
    # directory, and the EOCD record.
    sections = [head, cd, eocd]
    digests = []
    for section in sections:
        offset = 0
        while offset < len(section):
            piece = section[offset:offset + chunk_size]
            chunk = b'\xa5' + struct.pack('<I', len(piece)) + piece
            digests.append(hashlib.sha256(chunk).digest())
            offset += chunk_size
    folded = b'\x5a' + struct.pack('<I', len(digests)) + b''.join(digests)
    return hashlib.sha256(folded).digest()


def verify(apk, cert):
    """Recompute the digest and check both the digest and the RSA signature."""
    blob = Path(apk).read_bytes()
    eocd_off, cd_off, _ = find_eocd(blob)
    block_off = existing_sig_block(blob, eocd_off)
    if block_off is None:
        raise SystemExit('no APK signing block')
    size = struct.unpack('<Q', blob[block_off:block_off + 8])[0]
    pairs = blob[block_off + 8:block_off + size]

    cursor, value = 0, None
    while cursor + 12 <= len(pairs):
        length, pair_id = struct.unpack('<QI', pairs[cursor:cursor + 12])
        if pair_id == V2_BLOCK_ID:
            value = pairs[cursor + 12:cursor + 8 + length]
        cursor += 8 + length
    if value is None:
        raise SystemExit('no v2 signature in the block')

    def take(buf, at):
        (n,) = struct.unpack('<I', buf[at:at + 4])
        return buf[at + 4:at + 4 + n], at + 4 + n

    signers, _ = take(value, 0)
    signer, _ = take(signers, 0)
    signed, at = take(signer, 0)
    signed_raw = signed
    digests, at2 = take(signed, 0)
    certs, at3 = take(signed, at2)
    _, at4 = take(signed, at3)                    # additional attributes
    signatures, after_sigs = take(signer, at)
    public_key, _ = take(signer, after_sigs)

    # Content digest: three segments, EOCD's central-directory offset pointing
    # at the signing block, exactly as in sign().
    eocd = bytearray(blob[eocd_off:])
    struct.pack_into('<I', eocd, 16, block_off)
    expected = chunk_digest(blob[:block_off], blob[cd_off:eocd_off], bytes(eocd))

    digest_entry, _ = take(digests, 0)             # digests = lp(entry)
    alg = struct.unpack('<I', digest_entry[:4])[0]
    stored, _ = take(digest_entry, 4)
    ok_digest = alg == 0x0103 and stored == expected
    print(f'content digest: {"ok" if ok_digest else "MISMATCH"}')

    sig_entry, _ = take(signatures, 0)             # signatures = lp(entry)
    sig_alg = struct.unpack('<I', sig_entry[:4])[0]
    sig, _ = take(sig_entry, 4)
    ok_sig = verify_signature(cert, public_key, sig, signed_raw)
    print(f'signature: {"ok" if ok_sig else "FAILED"} (algorithm 0x{sig_alg:04x})')
    if not (ok_digest and ok_sig):
        raise SystemExit('verification FAILED')
    print('verification passed')


def verify_signature(cert_path, public_key, sig, message):
    """RSASSA-PKCS1-v1_5 / SHA-256 over `message` with the cert's key."""
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes
    from cryptography.hazmat.primitives.asymmetric import padding
    from cryptography.exceptions import InvalidSignature

    cert_der = cert_to_der(cert_path)
    key = x509.load_der_x509_certificate(cert_der).public_key()
    from cryptography.hazmat.primitives import serialization
    if key.public_bytes(serialization.Encoding.DER,
                        serialization.PublicFormat.SubjectPublicKeyInfo) != public_key:
        print('public key in APK does not match the certificate')
        return False
    try:
        key.verify(sig, message, padding.PKCS1v15(), hashes.SHA256())
        return True
    except InvalidSignature:
        return False


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('apk')
    parser.add_argument('out', nargs='?')
    parser.add_argument('--key', help='PEM private key')
    parser.add_argument('--cert', help='PEM certificate (may be the same file)')
    parser.add_argument('--pass', dest='passphrase', default='')
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    if args.verify:
        verify(args.apk, args.cert)
    else:
        if not (args.out and args.key and args.cert):
            parser.error('signing needs OUT, --key and --cert')
        sign(args.apk, args.out, args.key, args.cert, args.passphrase)


if __name__ == '__main__':
    main()
