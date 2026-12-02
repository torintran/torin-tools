import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { generateCsr } from '../src/tools/csr/generate.ts';
import { CsrInputError, csrBytes, inspectCsr, maxInputLength } from '../src/tools/csr-decoder/inspect.ts';

const fixture = (name: string) => readFileSync(new URL('fixtures/csr/' + name, import.meta.url), 'utf8');
const code = (error: unknown) => error instanceof CsrInputError && error.code;

test('CSR decoder reads RSA subject, SANs, key usage and matches the OpenSSL public key fingerprint', async () => {
  const info = await inspectCsr(fixture('rsa.csr'));
  assert.deepEqual(info.subject, [
    { name: 'CN', value: 'a.example.com' }, { name: 'O', value: 'Ex Corp' },
    { name: 'C', value: 'VN' }, { name: 'E', value: 'x@example.com' },
  ]);
  assert.deepEqual(info.sans, [
    { type: 'dns', value: 'a.example.com' }, { type: 'dns', value: '*.b.example.com' },
    { type: 'ip', value: '10.0.0.1' }, { type: 'email', value: 'y@example.com' },
  ]);
  assert.deepEqual(info.publicKey, {
    algorithm: 'RSA', bits: 2048, curve: undefined,
    sha256: 'D8:A1:6C:32:DC:15:BB:6E:9E:70:AC:7A:8D:F5:3E:6B:8D:81:B7:4B:8F:D9:20:81:13:C1:19:BC:A0:F5:8D:CE',
  });
  assert.equal(info.signatureAlgorithm, 'sha256WithRSAEncryption');
  assert.equal(info.signature, 'valid');
  assert.deepEqual(info.keyUsage, ['digitalSignature', 'keyEncipherment']);
  assert.deepEqual(info.extendedKeyUsage, ['serverAuth']);
  assert.deepEqual(info.critical, ['2.5.29.15']);
  assert.deepEqual(info.warnings, []);

  const der = new Uint8Array(readFileSync(new URL('fixtures/csr/rsa.der', import.meta.url)));
  assert.deepEqual(await inspectCsr(der), info);
  const bare = fixture('rsa.csr').split('\n').filter((line) => line && !line.startsWith('-----')).join('');
  assert.deepEqual(await inspectCsr(bare), info);
  const microsoft = fixture('rsa.csr').replaceAll('CERTIFICATE REQUEST', 'NEW CERTIFICATE REQUEST');
  assert.deepEqual(await inspectCsr('Bearer junk\n' + microsoft + '\ntrailing'), info);
});

test('CSR decoder reports EC, EdDSA and RSA-PSS keys and their signature support', async () => {
  const ec = await inspectCsr(fixture('ec.csr'));
  assert.equal(ec.publicKey.algorithm, 'EC');
  assert.equal(ec.publicKey.curve, 'P-384 (secp384r1)');
  assert.equal(ec.publicKey.sha256.slice(0, 11), '84:33:28:EB');
  assert.equal(ec.signatureAlgorithm, 'ecdsa-with-SHA384');
  assert.equal(ec.signature, 'valid');
  assert.deepEqual(ec.warnings, ['noSan']);

  const ed = await inspectCsr(fixture('ed.csr'));
  assert.deepEqual([ed.publicKey.algorithm, ed.signatureAlgorithm, ed.signature], ['Ed25519', 'Ed25519', 'valid']);
  const ed448 = await inspectCsr(fixture('ed448.csr'));
  assert.deepEqual([ed448.publicKey.algorithm, ed448.signature], ['Ed448', 'unsupported']);

  const pss = await inspectCsr(fixture('pss.csr'));
  assert.deepEqual([pss.publicKey.algorithm, pss.publicKey.bits, pss.signatureAlgorithm, pss.signature],
    ['RSA-PSS', 2048, 'RSASSA-PSS (SHA-256)', 'valid']);
});

test('CSR decoder flags weak requests, unusual names and hides the challenge password', async () => {
  const weak = await inspectCsr(fixture('sha1.csr'));
  assert.deepEqual(weak.warnings, ['weakHash', 'smallRsaKey']);
  assert.equal(weak.publicKey.bits, 1024);
  assert.deepEqual(weak.subject.map(({ name }) => name), ['CN', 'serialNumber', 'street', 'DC']);
  assert.deepEqual(weak.sans.map(({ type }) => type), ['url', 'upn', 'id', 'ip']);
  assert.equal(weak.sans[3].value, '2001:db8::1');

  const challenge = await inspectCsr(fixture('chal.csr'));
  assert.deepEqual(challenge.attributes, [
    { oid: '1.2.840.113549.1.9.2', name: 'unstructuredName', value: 'un' },
    { oid: '1.2.840.113549.1.9.7', name: 'challengePassword', hidden: true },
  ]);
  assert.equal(JSON.stringify(challenge).includes('secret123'), false);
});

test('CSR decoder detects a tampered signature and rejects input that is not a CSR', async () => {
  assert.equal((await inspectCsr(fixture('bad.csr'))).signature, 'invalid');
  await assert.rejects(inspectCsr('   '), (error) => code(error) === 'empty');
  await assert.rejects(inspectCsr('-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----'),
    (error) => code(error) === 'notCsr' && (error as CsrInputError).label === 'PRIVATE KEY');
  await assert.rejects(inspectCsr('not base64!'), (error) => code(error) === 'invalid');
  await assert.rejects(inspectCsr('-----BEGIN CERTIFICATE REQUEST-----\nMAA=\n-----END CERTIFICATE REQUEST-----'),
    (error) => code(error) === 'invalid');
  assert.throws(() => csrBytes('A'.repeat(maxInputLength + 1)), (error) => code(error) === 'tooLarge');
});

test('CSR decoder reads back what the CSR Generator produces', async () => {
  const { csr } = await generateCsr({ CN: 'tools.example.com', O: 'Example', C: 'VN' }, ['tools.example.com', 'www.example.com'], 3072);
  const info = await inspectCsr(csr);
  assert.equal(info.subjectText, 'CN=tools.example.com, O=Example, C=VN');
  assert.deepEqual(info.sans.map(({ value }) => value), ['tools.example.com', 'www.example.com']);
  assert.deepEqual([info.publicKey.algorithm, info.publicKey.bits, info.signature], ['RSA', 3072, 'valid']);
});
