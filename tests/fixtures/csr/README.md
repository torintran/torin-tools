# CSR fixtures

Synthetic PKCS #10 requests created with OpenSSL 3 on 2026-12-02 for `tests/csr.test.ts`. The private keys were discarded. Names use `example.com` and documentation IP ranges.

| File | Command highlights |
| --- | --- |
| `rsa.csr`, `rsa.der` | RSA 2048, SHA-256, SAN `DNS:a.example.com, DNS:*.b.example.com, IP:10.0.0.1, email:y@example.com`, critical keyUsage `digitalSignature, keyEncipherment`, EKU `serverAuth` |
| `bad.csr` | `rsa.csr` with one signature byte flipped |
| `ec.csr` | EC P-384, `-sha384`, no SAN |
| `ed.csr`, `ed448.csr` | Ed25519 and Ed448 |
| `pss.csr` | RSA-PSS key (`-newkey rsa-pss`, 2048 bit) |
| `sha1.csr` | RSA 1024, `-sha1`, subject `serialNumber`/`street`/`DC`, SAN URI, UPN otherName, RID and IPv6 |
| `chal.csr` | EC P-256 with `challengePassword` and `unstructuredName` attributes |

Expected values come from `openssl req -noout -text -verify` and `openssl pkey -pubin -outform DER | sha256sum`.
