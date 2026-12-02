import assert from 'node:assert/strict';
import test from 'node:test';
import { compile, groupNames, maxMatches, RegexSyntaxError, runRegex, segments } from '../src/tools/regex-tester/regex.ts';

test('lists every match with numbered and named groups and their positions', () => {
  const result = runRegex({ pattern: '(?<year>\\d{4})-(\\d{2})(?:x)?', flags: 'g', text: 'a 2024-05 b 2025-06x' });
  assert.equal(result.matches.length, 2);
  assert.equal(result.groupCount, 2);
  assert.deepEqual(result.matches[1], {
    index: 12, end: 20, value: '2025-06x',
    groups: [{ name: 'year', value: '2025', start: 12, end: 16 }, { name: undefined, value: '06', start: 17, end: 19 }],
  });
});

test('without g only the first match is listed, as in JavaScript', () => {
  const result = runRegex({ pattern: '\\d', flags: '', text: 'a1b2' });
  assert.equal(result.firstOnly, true);
  assert.deepEqual(result.matches.map(({ value }) => value), ['1']);
});

test('sticky matching stops at the first gap', () => {
  assert.equal(runRegex({ pattern: 'a', flags: 'y', text: 'aab' }).matches.length, 1);
  assert.equal(runRegex({ pattern: 'a', flags: 'gy', text: 'aaba' }).matches.length, 2);
});

test('zero-length matches advance instead of looping, by code point with u', () => {
  assert.equal(runRegex({ pattern: '', flags: 'g', text: 'abc' }).matches.length, 4);
  assert.deepEqual(runRegex({ pattern: 'a*', flags: 'gu', text: '😀a' }).matches.map(({ index }) => index), [0, 2, 3]);
});

test('stops listing after the match limit', () => {
  const result = runRegex({ pattern: 'x', flags: 'g', text: 'x'.repeat(maxMatches + 5) });
  assert.equal(result.matches.length, maxMatches);
  assert.equal(result.truncated, true);
});

test('replacement uses JavaScript $ syntax and honors g', () => {
  assert.equal(runRegex({ pattern: '(?<y>\\d{4})-(\\d{2})', flags: 'g', text: '2024-05 2025-06', replacement: '$2/$<y>' }).replaced, '05/2024 06/2025');
  assert.equal(runRegex({ pattern: 'o', flags: '', text: 'foo', replacement: '[$&$$]' }).replaced, 'f[o$]o');
});

test('unmatched optional groups are reported as undefined', () => {
  const [match] = runRegex({ pattern: 'a(b)?', flags: 'g', text: 'a' }).matches;
  assert.deepEqual(match.groups, [{ name: undefined, value: undefined, start: undefined, end: undefined }]);
});

test('syntax errors keep the engine reason without the pattern echo', () => {
  assert.throws(() => compile('(', ''), (error) => error instanceof RegexSyntaxError && error.detail === 'Unterminated group');
  assert.throws(() => compile('a', 'uv'), RegexSyntaxError);
});

test('group names are found in source order, skipping classes, escapes and lookarounds', () => {
  assert.deepEqual(groupNames('[(](a)\\((?<n>b)(?=c)(?<=d)(?<!e)(?:f)'), [undefined, 'n']);
});

test('highlight segments skip empty matches', () => {
  const { matches } = runRegex({ pattern: 'b|', flags: 'g', text: 'abc' });
  assert.deepEqual(segments('abc', matches), [{ text: 'a' }, { text: 'b', match: 1 }, { text: 'c' }]);
});
