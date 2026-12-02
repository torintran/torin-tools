# X.509 fixtures

Synthetic certificates created with OpenSSL 3.0.13 on 2026-12-02 for `tests/certificate.test.ts`. Private keys were discarded. Names use `example.com` and documentation IP ranges.

| File | Content |
| --- | --- |
| `root.pem` | RSA 2048 self-signed root, SHA-256, critical `CA:TRUE`, `keyCertSign, cRLSign`, 20 years |
| `leaf.pem`, `leaf.der` | EC P-256 leaf `tools.example.com`, serial `0x00deadbeef`, signed by an EC P-384 intermediate; SAN DNS/IP/email, EKU `serverAuth, clientAuth`, AIA, CRL DP, policy `2.23.140.1.2.2`, 397 days |
| `chain.pem` | leaf, intermediate (serial `0x1001`, `pathlen:0`), root in that order |
| `reversed.pem` | the same chain root first |
| `ed.pem` | Ed25519 self-signed, 30 days |
| `impostor.pem` | EC P-384 self-signed CA with the intermediate's exact subject but another key |
| `old.pem` | Version 1 (no extensions), RSA 1024, `sha1WithRSAEncryption`, 1 day |

Expected values come from `openssl x509 -noout -text -serial -dates -fingerprint -sha256|-sha1` and `openssl verify -CAfile root.pem -untrusted int.pem leaf.pem` (OK).
