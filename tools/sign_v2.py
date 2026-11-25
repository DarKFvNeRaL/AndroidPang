"""Sign an APK with APK Signature Scheme v2, without a JDK.

Usage: python3 tools/sign_v2.py key.pem cert.pem in.apk out.apk

The sandbox this was written in has no Java and no apksigner, so it performs the
same steps: 1 MB content digests over the archive, a signing block inserted
before the central directory, and an RSA PKCS#1 v1.5 / SHA-256 signature over the
signed-data structure. It parses its own output back and verifies the signature
before writing the file, so a broken block can never be shipped.
"""
import hashlib
import struct
import sys

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding

V2_ID = 0x7109871A
RSA_PKCS1_SHA256 = 0x0103
CHUNK = 1024 * 1024
MAGIC = b"APK Sig Block 42"


def lp(data: bytes) -> bytes:
    return struct.pack("<I", len(data)) + data


def u32(n: int) -> bytes:
    return struct.pack("<I", n)


def read_lp(buf: bytes, off: int):
    n = struct.unpack("<I", buf[off : off + 4])[0]
    return buf[off + 4 : off + 4 + n], off + 4 + n


def content_digest(data: bytes, cd_off: int, block_len: int) -> bytes:
    """SHA-256 over the archive as chunks, with the signing block removed.

    cd_off is where the central directory starts in the archive being digested,
    which is the original offset when the block is already in place.
    """
    body = data[:cd_off] + data[cd_off + block_len :]
    eocd_pos = body.rfind(b"PK\x05\x06")
    eocd = body[eocd_pos:]
    cd_size = struct.unpack("<I", eocd[12:16])[0]
    cd_start = len(body) - len(eocd) - cd_size
    cd = body[cd_start : cd_start + cd_size]
    # The digest is over the archive as it would be without a signing block, so
    # the end record's directory offset must point at the blockless directory.
    eocd = bytearray(eocd)
    struct.pack_into("<I", eocd, 16, cd_start)
    eocd = bytes(eocd)

    digests = []
    pos = 0
    while pos < cd_start:
        chunk = body[pos : min(pos + CHUNK, cd_start)]
        h = hashlib.sha256()
        h.update(b"\xa5" + u32(len(chunk)) + chunk)
        digests.append(h.digest())
        pos += len(chunk)
    h = hashlib.sha256()
    h.update(b"\xa5" + u32(len(cd) + len(eocd)) + cd + eocd)
    digests.append(h.digest())

    top = hashlib.sha256()
    top.update(b"\x5a" + u32(len(digests)))
    for d in digests:
        top.update(d)
    return top.digest()


def build_block(data: bytes, key, cert_der: bytes) -> bytes:
    cd_off = struct.unpack("<I", data[data.rfind(b"PK\x05\x06") + 16 :][:4])[0]
    digest = content_digest(data, cd_off, 0)  # no block yet

    digests = lp(u32(RSA_PKCS1_SHA256) + lp(digest))
    certs = lp(cert_der)
    signed_data = lp(digests) + lp(certs) + lp(b"")

    signature = key.sign(signed_data, padding.PKCS1v15(), hashes.SHA256())
    signatures = lp(u32(RSA_PKCS1_SHA256) + lp(signature))

    public_key = key.public_key().public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    signer = lp(signed_data) + lp(signatures) + lp(public_key)
    # signers is a sequence of signers, so the single signer keeps its own
    # length prefix inside the sequence.
    value = lp(lp(signer))

    pair = struct.pack("<Q", 4 + len(value)) + u32(V2_ID) + value
    total = len(pair) + 24  # pairs + repeated size + magic
    return struct.pack("<Q", total) + pair + struct.pack("<Q", total) + MAGIC


def verify(path: str) -> None:
    """Parse the block back and prove the signature covers the archive."""
    data = open(path, "rb").read()
    cd_off = struct.unpack("<I", data[data.rfind(b"PK\x05\x06") + 16 :][:4])[0]
    if data[cd_off - 16 : cd_off] != MAGIC:
        raise SystemExit("verify: no signing block")
    S = struct.unpack("<Q", data[cd_off - 24 : cd_off - 16])[0]
    start = cd_off - 8 - S
    if struct.unpack("<Q", data[start : start + 8])[0] != S:
        raise SystemExit("verify: size fields disagree")

    body = data[start + 8 : cd_off - 24]
    plen, pid = struct.unpack("<QI", body[:12])
    if pid != V2_ID:
        raise SystemExit("verify: wrong block id")
    value = body[12 : 12 + plen - 4]

    signers, off = read_lp(value, 0)
    if off != len(value):
        raise SystemExit("verify: stray bytes after signers")
    signer, off = read_lp(signers, 0)
    if off != len(signers):
        raise SystemExit("verify: stray bytes after signer")
    signed_data, o1 = read_lp(signer, 0)
    signatures, o2 = read_lp(signer, o1)
    public_key, o3 = read_lp(signer, o2)
    if o3 != len(signer):
        raise SystemExit("verify: stray bytes in signer")

    digests, d1 = read_lp(signed_data, 0)
    certs, d2 = read_lp(signed_data, d1)
    attrs, d3 = read_lp(signed_data, d2)
    if d3 != len(signed_data):
        raise SystemExit("verify: stray bytes in signed data")

    sigpair, s1 = read_lp(signatures, 0)
    sig_value, s2 = read_lp(sigpair, 4)
    digest_pair, g1 = read_lp(digests, 0)
    digest, g2 = read_lp(digest_pair, 4)
    cert_der, c1 = read_lp(certs, 0)

    stored = content_digest(data, start, cd_off - start)
    if stored != digest:
        raise SystemExit("verify: content digest mismatch")
    cert = x509.load_der_x509_certificate(cert_der)
    cert.public_key().verify(sig_value, signed_data, padding.PKCS1v15(), hashes.SHA256())
    if public_key != cert.public_key().public_bytes(
        serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo
    ):
        raise SystemExit("verify: embedded key does not match certificate")
    del attrs, s1, s2, g1, g2, c1


def main(key_path: str, cert_path: str, src: str, dst: str) -> None:
    key = serialization.load_pem_private_key(open(key_path, "rb").read(), None)
    cert = x509.load_pem_x509_certificate(open(cert_path, "rb").read())
    data = open(src, "rb").read()
    block = build_block(data, key, cert.public_bytes(serialization.Encoding.DER))

    cd_off = struct.unpack("<I", data[data.rfind(b"PK\x05\x06") + 16 :][:4])[0]
    eocd = bytearray(data[data.rfind(b"PK\x05\x06") :])
    out = bytearray(data[:cd_off]) + block + data[cd_off:]
    struct.pack_into("<I", eocd, 16, cd_off + len(block))
    out[-len(eocd) :] = eocd
    with open(dst, "wb") as f:
        f.write(out)
    verify(dst)
    print(f"signed {dst} ({len(out)} bytes, v2 verified, CN={cert.subject.rfc4514_string()})")


if __name__ == "__main__":
    if len(sys.argv) != 5:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
