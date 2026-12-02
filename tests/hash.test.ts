import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import test from 'node:test';
import { algorithmIds, decodeInput, formatDigest, hashAll, hashFile, HashInputError, matchesExpected, type Algorithm } from '../src/tools/hash-generator/hash.ts';

const nodeName: Record<Algorithm, string> = {
  md5: 'md5', sha1: 'sha1', sha224: 'sha224', sha256: 'sha256', sha384: 'sha384', sha512: 'sha512',
  'sha3-256': 'sha3-256', 'sha3-512': 'sha3-512',
};
const text = (value: string) => new TextEncoder().encode(value);
const hex = (data: Uint8Array, ids = algorithmIds, key?: Uint8Array) =>
  Object.fromEntries([...hashAll(data, ids, key)].map(([id, bytes]) => [id, formatDigest(bytes, 'hex')]));

test('Hash Generator matches published vectors (RFC 1321, FIPS 180-4, FIPS 202)', () => {
  assert.deepEqual(hex(text('abc')), {
    md5: '900150983cd24fb0d6963f7d28e17f72',
    sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
    sha224: '23097d223405d8228642a477bda255b32aadbce4bda0b3f7e36c9da7',
    sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    sha384: 'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
    sha512: 'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    'sha3-256': '3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532',
    'sha3-512': 'b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0',
  });
  assert.equal(hex(new Uint8Array(), ['md5']).md5, 'd41d8cd98f00b204e9800998ecf8427e');
  assert.equal(hex(new Uint8Array(), ['sha256']).sha256, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
});

test('Hash Generator HMAC matches RFC 2202 and RFC 4231 test case 2', () => {
  const result = hex(text('what do ya want for nothing?'), ['md5', 'sha1', 'sha256', 'sha512'], text('Jefe'));
  assert.equal(result.md5, '750c783e6ab0b503eaa86e310a5db738');
  assert.equal(result.sha1, 'effcdf6ae5eb2fa2d27416d5f184df9c259a7c79');
  assert.equal(result.sha256, '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  assert.equal(result.sha512, '164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737');
  // RFC 4231 test case 6: a 131-byte key, longer than the SHA-256 block.
  const long = hex(text('Test Using Larger Than Block-Size Key - Hash Key First'), ['sha256'], new Uint8Array(131).fill(0xaa));
  assert.equal(long.sha256, '60e431591ee0b67f0d8a26aacbf5b77f8e0bc6213728c5140546040f0ee37f54');
});

test('Hash Generator agrees with OpenSSL (node:crypto) on random data, keys and chunked files', async () => {
  for (const size of [1, 55, 56, 64, 1000, 70_000]) {
    const data = randomBytes(size);
    const key = randomBytes(size % 200);
    const plain = hex(data);
    const keyed = hex(data, algorithmIds, key);
    for (const id of algorithmIds) {
      assert.equal(plain[id], createHash(nodeName[id]).update(data).digest('hex'), id + ' ' + size);
      assert.equal(keyed[id], createHmac(nodeName[id], key).update(data).digest('hex'), 'HMAC ' + id + ' ' + size);
    }
  }
  const data = randomBytes(9 * 1024 * 1024 + 17);
  const seen: number[] = [];
  const result = await hashFile(new Blob([data]), ['sha256', 'md5'], undefined, (done) => seen.push(done), new AbortController().signal);
  assert.equal(formatDigest(result.get('sha256')!, 'hex'), createHash('sha256').update(data).digest('hex'));
  assert.equal(formatDigest(result.get('md5')!, 'hex'), createHash('md5').update(data).digest('hex'));
  assert.deepEqual(seen, [4 * 1024 * 1024, 8 * 1024 * 1024, data.length]);
  const aborted = new AbortController();
  aborted.abort();
  await assert.rejects(hashFile(new Blob([data]), ['sha256'], undefined, () => {}, aborted.signal), { name: 'AbortError' });
});

test('Hash Generator decodes hex and Base64 input, formats output and compares checksums', () => {
  assert.deepEqual(decodeInput('48 65 6C 6c\n6f', 'hex'), text('Hello'));
  assert.deepEqual(decodeInput('0x48656c6c6f', 'hex'), text('Hello'));
  assert.deepEqual(decodeInput('SGVsbG8=', 'base64'), text('Hello'));
  assert.deepEqual(decodeInput('SGVsbG8', 'base64'), text('Hello'));
  assert.deepEqual(decodeInput('Tran Viet', 'text'), text('Tran Viet'));
  assert.throws(() => decodeInput('abc', 'hex'), (error) => error instanceof HashInputError && error.code === 'hex');
  assert.throws(() => decodeInput('zz', 'hex', 'key'), (error) => error instanceof HashInputError && error.field === 'key');
  assert.throws(() => decodeInput('***', 'base64'), (error) => error instanceof HashInputError && error.code === 'base64');

  const digest = hashAll(text('abc'), ['sha256']).get('sha256')!;
  assert.equal(formatDigest(digest, 'HEX'), 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD');
  assert.equal(formatDigest(digest, 'base64'), 'ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
  assert.equal(matchesExpected(' BA7816BF 8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD ', digest), true);
  assert.equal(matchesExpected('0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', digest), true);
  assert.equal(matchesExpected('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=', digest), true);
  assert.equal(matchesExpected('ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0', digest), true);
  assert.equal(matchesExpected('ba7816bf', digest), false);
  assert.equal(matchesExpected('', digest), false);
});
