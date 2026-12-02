import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addRecent, clearRecent, readToolLists, RECENT_LIMIT, togglePinned, TOOLS_KEY } from '../src/app/recent-tools.ts';
import { normalizeSearch, rankMatches } from '../src/app/search.ts';
import { parseToolOptions, serializeToolOptions, splitRoute } from '../src/app/url-options.ts';
import { convertDateTime, DateTimeError, suggestDateFormat } from '../src/tools/date-time-converter/convert.ts';
import { findPrecisionLoss, parsesAsJsonc } from '../src/tools/json-formatter/format.ts';
import { decodeJwt, JwtError } from '../src/tools/jwt/codec.ts';
import { convertTemperature, normalizeDecimal } from '../src/tools/temperature-converter/convert.ts';

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
  };
}

test('search normalizes Vietnamese diacritics, spacing and synonyms', () => {
  assert.equal(normalizeSearch('  Giải MÃ  Đồng-hồ '), 'giai ma dong ho');
  const items = [
    { name: 'Base64 Encode / Decode', keywords: ['giải mã'], other: [] },
    { name: 'UUID Generator', keywords: ['uuid', 'guid', 'v4'], other: [] },
    { name: 'JWT Decoder', keywords: ['giải mã', 'bearer'], other: [] },
  ];
  const names = (query: string) => rankMatches(query, items, (item) => item).map((item) => item.name);
  assert.deepEqual(names('base 64'), ['Base64 Encode / Decode']);
  assert.deepEqual(names('B64'), ['Base64 Encode / Decode']);
  assert.deepEqual(names('uuid v4'), ['UUID Generator']);
  assert.deepEqual(names('GUID'), ['UUID Generator']);
  assert.deepEqual(names('giai ma'), ['Base64 Encode / Decode', 'JWT Decoder']);
  assert.deepEqual(names('jwt'), ['JWT Decoder']);
  assert.deepEqual(names('xyz123'), []);
  assert.equal(names('').length, 3);
});

test('recent and pinned tools store only known tool IDs with limits', () => {
  const storage = memoryStorage();
  const known = (id: string) => /^tool-\d+$/.test(id);
  for (let index = 0; index < RECENT_LIMIT + 2; index++) addRecent(storage, known, 'tool-' + index);
  addRecent(storage, known, 'tool-3');
  addRecent(storage, known, 'synthetic-secret-input');
  togglePinned(storage, known, 'tool-1');
  togglePinned(storage, known, 'tool-2');
  togglePinned(storage, known, 'tool-1');
  const lists = readToolLists(storage, known);
  assert.equal(lists.recent.length, RECENT_LIMIT);
  assert.equal(lists.recent[0], 'tool-3');
  assert.deepEqual(lists.pinned, ['tool-2']);
  assert.doesNotMatch(storage.items.get(TOOLS_KEY)!, /secret/);
  assert.deepEqual(Object.keys(JSON.parse(storage.items.get(TOOLS_KEY)!)).sort(), ['pinned', 'recent']);
  storage.setItem(TOOLS_KEY, JSON.stringify({ recent: ['tool-1', 'removed-tool', 42], pinned: 'x', value: 'mock-data' }));
  assert.deepEqual(readToolLists(storage, known), { recent: ['tool-1'], pinned: [] });
  storage.setItem(TOOLS_KEY, '{broken');
  assert.deepEqual(readToolLists(storage, known), { recent: [], pinned: [] });
  assert.deepEqual(clearRecent(storage, known).recent, []);
});

test('URL options keep only allow-listed keys and values', () => {
  const schema = { version: ['v4', 'v7'], count: (value: string) => /^\d{1,3}$/.test(value) && Number(value) <= 100 } as const;
  const defaults = { version: 'v7', count: '1' };
  assert.deepEqual(splitRoute('#uuid?version=v4&count=10'), { route: 'uuid', query: 'version=v4&count=10' });
  assert.deepEqual(splitRoute('#jwt'), { route: 'jwt', query: '' });
  assert.deepEqual(parseToolOptions('version=v4&count=10&token=secret', schema, defaults), { version: 'v4', count: '10' });
  assert.deepEqual(parseToolOptions('version=v9&count=1000', schema, defaults), defaults);
  assert.equal(serializeToolOptions({ version: 'v4', count: '1' }, schema, defaults), 'version=v4');
  assert.equal(serializeToolOptions(defaults, schema, defaults), '');
});

test('Date-time errors carry codes and suggest Auto detect for a recognizable value', () => {
  assert.throws(() => convertDateTime('2026-12-02T14:30:00+07:00', 'unix-ms'),
    (error) => error instanceof DateTimeError && error.code === 'unix-ms');
  assert.equal(suggestDateFormat('2026-12-02T14:30:00+07:00', 'unix-ms'), 'rfc3339');
  assert.equal(suggestDateFormat('2026-12-02T14:30:00+07:00', 'auto'), undefined);
  assert.equal(suggestDateFormat('not a date', 'unix-ms'), undefined);
  assert.equal(convertDateTime('2026-12-02T14:30:00+07:00').outputs.find((row) => row.id === 'unix-s')?.value, '1796196600');
});

test('JSON precision scan reports lossy numbers outside strings and comments', () => {
  const report = findPrecisionLoss('{\n  "id": 12345678901234567890,\n  "text": "99999999999999999999",\n  // 88888888888888888888\n  "ok": 0.30000000000000004,\n  "big": 1e400\n}');
  assert.equal(report.count, 2);
  assert.deepEqual(report.samples[0], { line: 2, source: '12345678901234567890', parsed: '12345678901234567000' });
  assert.deepEqual(report.samples[1], { line: 6, source: '1e400', parsed: 'null' });
  assert.equal(findPrecisionLoss('{"safe": 9007199254740991, "pi": 3.14}').count, 0);
  assert.equal(parsesAsJsonc('{"a": 1,}'), true);
  assert.equal(parsesAsJsonc('{"a": }'), false);
});

test('Temperature accepts one decimal comma', () => {
  assert.equal(normalizeDecimal(' 36,6 '), '36.6');
  assert.equal(normalizeDecimal('1,2,3'), '1,2,3');
  assert.equal(convertTemperature('36,6', 'C')?.F.toFixed(2), '97.88');
  assert.equal(convertTemperature('36.6', 'C')?.F.toFixed(2), '97.88');
  assert.equal(convertTemperature('1.000,5', 'C'), undefined);
});

test('JWT structure errors report the number of parts', () => {
  assert.throws(() => decodeJwt('abc.def'), (error) => error instanceof JwtError && error.code === 'parts' && error.parts === 2);
  assert.throws(() => decodeJwt('a.b.c.d.e'), (error) => error instanceof JwtError && error.code === 'jwe');
  assert.throws(() => decodeJwt('a$.b.c'), (error) => error instanceof JwtError && error.code === 'segment');
});
