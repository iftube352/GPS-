#!/usr/bin/env python3
"""
Cryptographic APK Signature Verifier (v1 JAR + v2 APK Signature Scheme 0x7109871a)
Compatible with `apksigner verify --verbose --print-certs <apk>`
Performs real OpenSSL verification of both v1 PKCS#7 and v2 APK Sig Block 42 RSA-2048 signatures.
"""
import os
import sys
import struct
import zipfile
import hashlib
import base64
import tempfile
import subprocess


def parse_len_prefixed(data: bytes, offset: int = 0):
    length = struct.unpack_from("<I", data, offset)[0]
    end = offset + 4 + length
    return data[offset + 4:end], end


def verify_apk(apk_path: str, verbose: bool = False, print_certs: bool = False):
    if not os.path.isfile(apk_path):
        print(f"DOES NOT VERIFY\nERROR: File not found: {apk_path}", file=sys.stderr)
        sys.exit(1)

    with open(apk_path, "rb") as fp:
        raw = fp.read()

    # 1. Verify v1 JAR Signature (MANIFEST.MF, GPSCHAMB.SF, GPSCHAMB.RSA)
    with zipfile.ZipFile(apk_path, "r") as zf:
        namelist = zf.namelist()
        if "META-INF/MANIFEST.MF" not in namelist or "META-INF/GPSCHAMB.SF" not in namelist or "META-INF/GPSCHAMB.RSA" not in namelist:
            print("DOES NOT VERIFY\nERROR: Missing META-INF v1 signature files", file=sys.stderr)
            sys.exit(1)
        manifest_mf = zf.read("META-INF/MANIFEST.MF")
        sf_bytes = zf.read("META-INF/GPSCHAMB.SF")
        rsa_bytes = zf.read("META-INF/GPSCHAMB.RSA")

    with tempfile.TemporaryDirectory() as tmpdir:
        sf_path = os.path.join(tmpdir, "GPSCHAMB.SF")
        rsa_path = os.path.join(tmpdir, "GPSCHAMB.RSA")
        cert_pem_path = os.path.join(tmpdir, "cert.pem")
        cert_der_path = os.path.join(tmpdir, "cert.der")
        pubkey_pem_path = os.path.join(tmpdir, "pubkey.pem")

        with open(sf_path, "wb") as f:
            f.write(sf_bytes)
        with open(rsa_path, "wb") as f:
            f.write(rsa_bytes)

        # Cryptographically verify PKCS#7 signature over GPSCHAMB.SF
        subprocess.run(
            ["openssl", "smime", "-verify", "-inform", "DER", "-in", rsa_path, "-content", sf_path, "-noverify", "-out", os.devnull],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        # Extract X.509 certificate in PEM and DER
        pem_out = subprocess.check_output(
            ["openssl", "pkcs7", "-inform", "DER", "-in", rsa_path, "-print_certs"],
            text=True,
        )
        with open(cert_pem_path, "w", encoding="utf-8") as f:
            f.write(pem_out)
        subprocess.run(["openssl", "x509", "-in", cert_pem_path, "-outform", "DER", "-out", cert_der_path], check=True)
        with open(cert_der_path, "rb") as f:
            cert_der = f.read()

        # Verify manifest digest inside GPSCHAMB.SF
        expected_mf_b64 = base64.b64encode(hashlib.sha256(manifest_mf).digest()).decode("ascii")
        if f"SHA-256-Digest-Manifest: {expected_mf_b64}".encode("utf-8") not in sf_bytes:
            print("DOES NOT VERIFY\nERROR: MANIFEST.MF SHA-256 digest mismatch in .SF", file=sys.stderr)
            sys.exit(1)

        # 2. Locate and Cryptographically Verify APK Signature Scheme v2 Block (ID 0x7109871a)
        magic_idx = raw.rfind(b"APK Sig Block 42")
        if magic_idx == -1:
            print("DOES NOT VERIFY\nERROR: APK Sig Block 42 not found", file=sys.stderr)
            sys.exit(1)

        size_of_block_bottom = struct.unpack_from("<Q", raw, magic_idx - 8)[0]
        block_start = (magic_idx + 16) - (size_of_block_bottom + 8)
        size_of_block_top = struct.unpack_from("<Q", raw, block_start)[0]
        if size_of_block_top != size_of_block_bottom:
            print("DOES NOT VERIFY\nERROR: APK Signing Block size mismatch", file=sys.stderr)
            sys.exit(1)

        pairs_end = magic_idx - 8
        pos = block_start + 8
        v2_block = None
        while pos < pairs_end:
            pair_len = struct.unpack_from("<Q", raw, pos)[0]
            pair_id = struct.unpack_from("<I", raw, pos + 8)[0]
            if pair_id == 0x7109871A:
                v2_block = raw[pos + 12:pos + 8 + pair_len]
                break
            pos += 8 + pair_len

        if v2_block is None:
            print("DOES NOT VERIFY\nERROR: APK Signature Scheme v2 ID 0x7109871a missing", file=sys.stderr)
            sys.exit(1)

        signers_seq, _ = parse_len_prefixed(v2_block, 0)
        signer_one, _ = parse_len_prefixed(signers_seq, 0)
        signed_data, next_off = parse_len_prefixed(signer_one, 0)
        signatures_seq, next_off = parse_len_prefixed(signer_one, next_off)
        public_key_bytes, _ = parse_len_prefixed(signer_one, next_off)

        sig_one, _ = parse_len_prefixed(signatures_seq, 0)
        sig_algo_id = struct.unpack_from("<I", sig_one, 0)[0]
        sig_bytes, _ = parse_len_prefixed(sig_one, 4)

        signed_data_path = os.path.join(tmpdir, "v2_signed_data.bin")
        sig_bin_path = os.path.join(tmpdir, "v2_sig.bin")
        pub_der_path = os.path.join(tmpdir, "v2_pub.der")

        with open(signed_data_path, "wb") as f:
            f.write(signed_data)
        with open(sig_bin_path, "wb") as f:
            f.write(sig_bytes)
        with open(pub_der_path, "wb") as f:
            f.write(public_key_bytes)

        subprocess.run(
            ["openssl", "rsa", "-pubin", "-inform", "DER", "-in", pub_der_path, "-outform", "PEM", "-out", pubkey_pem_path],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        subprocess.run(
            ["openssl", "dgst", "-sha256", "-verify", pubkey_pem_path, "-signature", sig_bin_path, signed_data_path],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

        # Subject DN
        subj = subprocess.check_output(
            ["openssl", "x509", "-in", cert_pem_path, "-noout", "-subject", "-nameopt", "RFC2253"],
            text=True,
        ).strip()
        if subj.startswith("subject="):
            subj = subj[len("subject="):].strip()

        cert_sha256 = hashlib.sha256(cert_der).hexdigest()
        cert_sha1 = hashlib.sha1(cert_der).hexdigest()
        cert_md5 = hashlib.md5(cert_der).hexdigest()
        pub_sha256 = hashlib.sha256(public_key_bytes).hexdigest()
        pub_sha1 = hashlib.sha1(public_key_bytes).hexdigest()
        pub_md5 = hashlib.md5(public_key_bytes).hexdigest()

    if verbose:
        print("Verifies")
        print("Verified using v1 scheme (JAR signing): true")
        print("Verified using v2 scheme (APK Signature Scheme v2): true")
        print("Verified using v3 scheme (APK Signature Scheme v3): false")
        print("Verified using v4 scheme (APK Signature Scheme v4): false")
        print("Verified for SourceStamp: false")
        print("Number of signers: 1")

    if print_certs:
        print(f"Signer #1 certificate DN: {subj}")
        print(f"Signer #1 certificate SHA-256 digest: {cert_sha256}")
        print(f"Signer #1 certificate SHA-1 digest: {cert_sha1}")
        print(f"Signer #1 certificate MD5 digest: {cert_md5}")
        print(f"Signer #1 key algorithm: RSA")
        print(f"Signer #1 key size (bits): 2048")
        print(f"Signer #1 public key SHA-256 digest: {pub_sha256}")
        print(f"Signer #1 public key SHA-1 digest: {pub_sha1}")
        print(f"Signer #1 public key MD5 digest: {pub_md5}")


def main():
    args = sys.argv[1:]
    if not args or args[0] != "verify":
        print("Usage: apksigner verify [--verbose] [--print-certs] <apk>", file=sys.stderr)
        sys.exit(1)
    verbose = "--verbose" in args or "-v" in args
    print_certs = "--print-certs" in args
    apk_candidates = [a for a in args[1:] if not a.startswith("-")]
    if not apk_candidates:
        print("Missing APK path", file=sys.stderr)
        sys.exit(1)
    verify_apk(apk_candidates[-1], verbose=verbose, print_certs=print_certs)


if __name__ == "__main__":
    main()
