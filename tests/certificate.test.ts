import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CertInputError, certificateBytes, inspectCertificates } from '../src/tools/certificate-decoder/inspect.ts';

const fixture = (name: string) => readFileSync(new URL('./fixtures/x509/' + name, import.meta.url), 'utf8');
const issued = new Date('2026-12-02T09:37:38Z');
const later = (days: number) => new Date(issued.getTime() + days * 86_400_000);

test('Certificate Decoder reads a leaf like OpenSSL does', async () => {
  const [leaf] = await inspectCertificates(fixture('leaf.pem'), later(10));
  assert.equal(leaf.version, 3);
  assert.equal(leaf.serial, 'DEADBEEF');
  assert.equal(leaf.subjectText, 'C=VN, ST=Ho Chi Minh, L=Thu Duc, O=Example Org, CN=tools.example.com');
  assert.equal(leaf.issuerText, 'C=VN, O=Example Org, CN=Example Issuing CA');
  assert.equal(leaf.notBefore.toISOString(), '2026-12-02T09:37:38.000Z');
  assert.equal(leaf.notAfter.toISOString(), '2028-01-03T09:37:38.000Z');
  assert.deepEqual(leaf.sans, [
    { type: 'dns', value: 'tools.example.com' }, { type: 'dns', value: '*.example.com' },
    { type: 'ip', value: '192.0.2.10' }, { type: 'email', value: 'admin@example.com' },
  ]);
  assert.deepEqual(leaf.publicKey, { algorithm: 'EC', bits: undefined, curve: 'P-256 (prime256v1)' });
  assert.equal(leaf.signatureAlgorithm, 'ecdsa-with-SHA256');
  assert.deepEqual(leaf.keyUsage, ['digitalSignature']);
  assert.deepEqual(leaf.extendedKeyUsage, ['serverAuth', 'clientAuth']);
  assert.deepEqual(leaf.basicConstraints, { ca: false, pathLength: undefined });
  assert.deepEqual(leaf.critical, ['2.5.29.19', '2.5.29.15']);
  assert.deepEqual(leaf.ocsp, ['http://ocsp.example.com']);
  assert.deepEqual(leaf.caIssuers, ['http://ca.example.com/int.crt']);
  assert.deepEqual(leaf.crl, ['http://crl.example.com/int.crl']);
  assert.deepEqual(leaf.policies, ['2.23.140.1.2.2']);
  assert.equal(leaf.fingerprints.sha256, '44:C0:D0:5F:22:50:7D:4A:E7:18:D1:E5:0A:B0:73:3A:09:C2:AE:4F:32:A1:E9:F4:84:77:76:4C:24:F6:C9:03');
  assert.equal(leaf.fingerprints.sha1, '98:64:B5:AF:BB:61:46:82:46:13:5A:01:D6:B0:0C:7C:27:4A:DC:90');
  assert.equal(leaf.status, 'valid');
  assert.equal(leaf.daysLeft, 387);
  assert.equal(leaf.signedBy, undefined);
  assert.deepEqual(leaf.warnings, []);

  const der = new Uint8Array(readFileSync(new URL('./fixtures/x509/leaf.der', import.meta.url)));
  const [fromDer] = await inspectCertificates(der, later(10));
  assert.equal(fromDer.fingerprints.sha256, leaf.fingerprints.sha256);
  const bare = fixture('leaf.pem').replace(/-----[A-Z ]+-----/g, '');
  assert.equal((await inspectCertificates(bare, later(10)))[0].serial, 'DEADBEEF');
});

test('Certificate Decoder checks chain order and each link signature', async () => {
  const chain = await inspectCertificates(fixture('chain.pem'), later(1));
  assert.deepEqual(chain.map(({ serial }) => serial), ['DEADBEEF', '1001', '66FE1423086133C546AAA8D62BFB5CD47D4B473B']);
  assert.deepEqual(chain.map(({ signedBy }) => signedBy), ['valid', 'valid', 'valid']);
  assert.deepEqual(chain[1].basicConstraints, { ca: true, pathLength: 0 });
  assert.equal(chain[1].publicKey.curve, 'P-384 (secp384r1)');
  assert.equal(chain[2].selfIssued, true);
  assert.deepEqual(chain[2].publicKey, { algorithm: 'RSA', bits: 2048, curve: undefined });
  assert.equal(chain[0].authorityKeyId, chain[1].subjectKeyId);

  const reversed = await inspectCertificates(fixture('reversed.pem'), later(1));
  assert.deepEqual(reversed.map(({ signedBy }) => signedBy), ['nameMismatch', 'nameMismatch', undefined]);

  // A different CA with the same name: the names match but the signature does not.
  const leaf = fixture('leaf.pem');
  const broken = await inspectCertificates(leaf + fixture('impostor.pem'), later(1));
  assert.equal(broken[0].signedBy, 'invalid');
});

test('Certificate Decoder reports validity windows, v1 certificates and weak keys', async () => {
  const [old] = await inspectCertificates(fixture('old.pem'), later(5));
  assert.equal(old.version, 1);
  assert.equal(old.signatureAlgorithm, 'sha1WithRSAEncryption');
  assert.deepEqual(old.publicKey, { algorithm: 'RSA', bits: 1024, curve: undefined });
  assert.equal(old.status, 'expired');
  assert.deepEqual(old.warnings, ['smallRsaKey', 'expired']);
  assert.equal(old.signedBy, 'valid');
  assert.equal(old.keyUsage, undefined);

  const [ed] = await inspectCertificates(fixture('ed.pem'), later(20));
  assert.equal(ed.publicKey.algorithm, 'Ed25519');
  assert.equal(ed.status, 'valid');
  assert.equal(ed.daysLeft, 10);
  assert.deepEqual(ed.warnings, ['expiringSoon']);
  assert.equal((await inspectCertificates(fixture('ed.pem'), later(-1)))[0].status, 'notYetValid');
});

test('Certificate Decoder rejects keys, CSRs and broken input with clear codes', async () => {
  const code = (input: string) => {
    try { certificateBytes(input); return 'ok'; } catch (error) { return (error as CertInputError).code; }
  };
  assert.equal(code(''), 'empty');
  assert.equal(code('-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----'), 'privateKey');
  assert.equal(code('-----BEGIN EC PRIVATE KEY-----\nMIIB\n-----END EC PRIVATE KEY-----'), 'privateKey');
  assert.equal(code(readFileSync(new URL('./fixtures/csr/rsa.csr', import.meta.url), 'utf8')), 'csr');
  assert.equal(code('-----BEGIN PUBLIC KEY-----\nMIIB\n-----END PUBLIC KEY-----'), 'notCertificate');
  assert.equal(code('-----BEGIN CERTIFICATE-----\nnot base64!\n-----END CERTIFICATE-----'), 'invalid');
  assert.equal(code('x'.repeat(600 * 1024)), 'tooLarge');
  assert.equal(code(fixture('leaf.pem').repeat(21)), 'tooMany');
  await assert.rejects(inspectCertificates('-----BEGIN CERTIFICATE-----\nMIIBAA==\n-----END CERTIFICATE-----'),
    (error) => error instanceof CertInputError && error.code === 'invalid' && error.index === 0);
});
