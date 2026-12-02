import assert from 'node:assert/strict';
import test from 'node:test';
import { randomInt, shuffle } from '../src/shared/secure-random.ts';
import {
  activeGroups, generatePassword, generateToken, PasswordError, passwordEntropy, sets, strength, tokenEntropy, type PasswordOptions,
} from '../src/tools/password-generator/generate.ts';

const base: PasswordOptions = {
  length: 20,
  include: { lower: true, upper: true, digits: true, symbols: true },
  symbols: sets.symbols,
  excludeAmbiguous: false,
  requireEach: true,
};

test('Password Generator uses only selected characters and includes each required type', () => {
  for (let run = 0; run < 500; run++) {
    const password = generatePassword({ ...base, length: 4 });
    assert.equal(password.length, 4);
    assert.match(password, /[a-z]/);
    assert.match(password, /[A-Z]/);
    assert.match(password, /[0-9]/);
    assert.match(password, /[^a-zA-Z0-9]/);
  }
  const digits = generatePassword({ ...base, include: { lower: false, upper: false, digits: true, symbols: false }, length: 128 });
  assert.match(digits, /^[0-9]{128}$/);
  const clear = generatePassword({ ...base, excludeAmbiguous: true, length: 128 });
  assert.doesNotMatch(clear, /[Il1|O0o]/);
  const custom = generatePassword({ ...base, include: { lower: false, upper: false, digits: false, symbols: true }, symbols: '! @ !', length: 16 });
  assert.match(custom, /^[!@]{16}$/);
});

test('Password Generator rejects impossible settings', () => {
  const code = (options: PasswordOptions) => {
    try { generatePassword(options); return 'ok'; } catch (error) { return (error as PasswordError).code; }
  };
  assert.equal(code({ ...base, include: { lower: false, upper: false, digits: false, symbols: false } }), 'noSets');
  assert.equal(code({ ...base, include: { lower: false, upper: false, digits: false, symbols: true }, symbols: '   ' }), 'noSets');
  assert.equal(code({ ...base, length: 3 }), 'length');
  assert.equal(code({ ...base, length: 129 }), 'length');
  assert.equal(code({ ...base, length: 4.5 }), 'length');
  assert.equal(code({ ...base, length: 4 }), 'ok');
  assert.equal(code({ ...base, length: 4, requireEach: false }), 'ok');
});

test('Password Generator reports entropy from the real character pool', () => {
  assert.deepEqual(activeGroups({ ...base, symbols: '!!a' }).map((group) => group.length), [26, 26, 10, 1]);
  assert.equal(Math.round(passwordEntropy({ ...base, include: { lower: true, upper: false, digits: false, symbols: false }, length: 10 })), 47);
  assert.equal(Math.floor(passwordEntropy(base)), 129);
  assert.equal(strength(40), 'weak');
  assert.equal(strength(60), 'fair');
  assert.equal(strength(80), 'strong');
  assert.equal(strength(128), 'veryStrong');
  assert.equal(tokenEntropy('hex', 32), 256);
  assert.equal(Math.round(tokenEntropy('alphanumeric', 22)), 131);
});

test('secure random helpers are uniform and secrets have the requested size', () => {
  const counts = new Array(10).fill(0);
  const samples = 100_000;
  for (let index = 0; index < samples; index++) counts[randomInt(10)]++;
  // Chi-square with 9 degrees of freedom: 27.88 is the 0.1% critical value.
  const chi = counts.reduce((sum, count) => sum + (count - samples / 10) ** 2 / (samples / 10), 0);
  assert.ok(chi < 27.88, 'chi-square ' + chi);
  assert.throws(() => randomInt(0), RangeError);
  assert.equal(randomInt(1), 0);
  assert.deepEqual(shuffle([1, 2, 3, 4, 5]).sort(), [1, 2, 3, 4, 5]);

  assert.match(generateToken('hex', 32), /^[0-9a-f]{64}$/);
  assert.match(generateToken('base64url', 32), /^[A-Za-z0-9_-]{43}$/);
  assert.match(generateToken('alphanumeric', 40), /^[A-Za-z0-9]{40}$/);
  assert.notEqual(generateToken('hex', 16), generateToken('hex', 16));
});
