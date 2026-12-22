import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { categories } from '../src/app/categories.ts';
import type { ToolDefinition } from '../src/app/tool.ts';
import { en } from '../src/i18n/messages/en.ts';
import { entriesEn, entriesVi } from '../src/i18n/messages/entries.ts';
import { createContext, exampleValues, initialValues, InputError, runMode, type Mode, type Output } from '../src/shared/quick-tool/types.ts';

const root = new URL('../src/tools/', import.meta.url);
const definitions: ToolDefinition[] = [];
const quick: { tool: ToolDefinition; modes: readonly Mode[] }[] = [];
for (const name of readdirSync(root)) {
  const tool = (await import(new URL(name + '/tool.ts', root).href) as { default: ToolDefinition }).default;
  definitions.push(tool);
  const modes = new URL(name + '/modes.ts', root);
  if (existsSync(modes)) quick.push({ tool, modes: (await import(modes.href) as { modes: readonly Mode[] }).modes });
}
const allModes = new Map(quick.flatMap(({ modes }) => modes.map((mode) => [mode.id, mode] as const)));
const english = createContext('en');

function run(id: string, values: Record<string, string> = {}): Output {
  const mode = allModes.get(id)!;
  const output = runMode(mode, { ...initialValues(mode), ...values }, english);
  assert.ok(output, id + ' gave no result');
  return output;
}
const text = (id: string, values: Record<string, string>) => run(id, values).text;
/** Result rows as an object keyed by English label. */
const rows = (id: string, values: Record<string, string>) =>
  Object.fromEntries((run(id, values).rows ?? []).map(([label, value]) => [english.t(label), value]));
const first = (id: string, values: Record<string, string>) => run(id, values).rows![0][1];
const table = (id: string, values: Record<string, string>) => run(id, values).table!.rows;
const fails = (id: string, values: Record<string, string>, message: RegExp) =>
  assert.throws(() => run(id, values), (error) => error instanceof InputError && message.test(error.message), id);

test('every page of a quick tool has a mode, a name and a category, and page URLs are unique', () => {
  const seen = new Set<string>(categories.map(({ id }) => id));
  for (const tool of definitions) {
    assert.ok(categories.some(({ groupKey }) => groupKey === tool.groupKey), tool.id + ' has no category');
    for (const id of [tool.id, ...(tool.pages ?? []).map((page) => page.id)]) {
      assert.ok(!seen.has(id), 'duplicate page ' + id);
      seen.add(id);
    }
    for (const page of tool.pages ?? []) assert.ok(en[page.nameKey] && en[page.descriptionKey], page.id);
  }
  for (const { tool, modes } of quick) {
    assert.deepEqual(modes.map(({ id }) => id).sort(), [tool.id, ...(tool.pages ?? []).map(({ id }) => id)].sort(), tool.id);
  }
  for (const key of Object.keys(entriesEn) as (keyof typeof entriesEn)[]) {
    assert.ok(seen.has(key.split('.')[1]), 'name without a page: ' + key);
    assert.ok(entriesVi[key], 'missing Vietnamese: ' + key);
  }
});

test('every mode is quiet while empty and its example works in both languages', () => {
  for (const [id, mode] of allModes) {
    for (const locale of ['en', 'vi'] as const) {
      const context = createContext(locale);
      runMode(mode, initialValues(mode), context);
      const output = runMode(mode, { ...initialValues(mode), ...exampleValues(mode, locale) }, context);
      assert.ok(output && (output.text || output.rows?.length || output.table?.rows.length), `${id} (${locale})`);
    }
  }
});

test('text tools', () => {
  assert.equal(text('sort-lines', { text: 'b\nitem 10\nitem 2\na', order: 'natural' }), 'a\nb\nitem 2\nitem 10');
  assert.equal(text('remove-duplicate-lines', { text: 'a\nb\na' }), 'a\nb');
  assert.equal(text('strip-html-tags', { text: '<p>a &lt; b</p><script>x()</script>' })!.trim(), 'a < b');
  assert.equal(text('find-and-replace', { text: 'a.b.c $1', find: '.', replacement: '$&' }), 'a$&b$&c $1');
  assert.equal(text('extract-emails', { text: 'x@y.co, x@y.co; not@' }), 'x@y.co');
  assert.deepEqual(rows('word-counter', { text: 'Xin chào thế giới 👋🏽' }).Words, '4');
  assert.equal(rows('character-counter', { text: '👋🏽é' }).Characters, '2');
  assert.equal(text('fancy-text-to-plain-text', { styled: '𝓗𝓲 𝟚' }), 'Hi 2');
  assert.match(run('whitespace-visualizer', { text: 'a\u200bb' }).text!, /U\+200B/);
});

test('text encodings round-trip UTF-8 and reject broken input', () => {
  const sample = 'Tiếng Việt 🐉';
  for (const [encode, decode] of [['text-to-hex', 'hex-to-text'], ['text-to-binary', 'binary-to-text'], ['text-to-octal', 'octal-to-text'],
    ['text-to-ascii', 'ascii-to-text'], ['base32-encoder', 'base32-decoder'], ['unicode-escape', 'unicode-unescape'], ['json-escape', 'json-unescape']]) {
    assert.equal(text(decode, { text: text(encode, { text: sample })! }), sample, encode);
  }
  // RFC 4648 section 10.
  assert.equal(text('base32-encoder', { text: 'foobar' }), 'MZXW6YTBOI======');
  assert.equal(text('rot13', { text: 'Why?' }), 'Jul?');
  assert.equal(text('morse-code-translator', { text: 'SOS' }), '... --- ...');
  fails('hex-to-text', { text: 'zz' }, /./);
  fails('base32-decoder', { text: '1' }, /./);
  fails('hex-to-text', { text: 'ff' }, /./);
});

test('JSON and SQL tools', () => {
  fails('json-validator', { text: '{"a":1,}' }, /./);
  const flat = text('json-flatten', { text: '{"a":{"b":[1,{"c":null}]}}' })!;
  assert.deepEqual(JSON.parse(text('json-unflatten', { text: flat })!), { a: { b: [1, { c: null }] } });
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  try { run('json-unflatten', { text: '{"__proto__.polluted":1}' }); } catch (error) { assert.ok(error instanceof InputError); }
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(run('json-diff', { before: '{"a":1,"b":2}', after: '{"b":2,"a":1}' }).table, undefined);
  assert.match(text('json-to-typescript', { text: '[{"a":1},{"a":"x","b":true}]' })!, /a: (number \| string|string \| number);[\s\S]*b\?: boolean;/);
  assert.match(text('csv-to-sql', { text: 'id,note\n1,"a, ""b""\nO\'Neil"' })!, /'a, "b"\nO''Neil'/);
  assert.equal(text('sql-minifier', { sql: "SELECT '--x' -- c\nFROM t /* y */" }), "SELECT '--x' FROM t");
  assert.match(text('sql-in-clause-generator', { values: "O'Neil" })!, /'O''Neil'/);
});

test('URL, Git and version tools', () => {
  assert.equal(text('url-cleaner', { urls: 'https://a.com/?utm_source=x&q=a%20b#h' }), 'https://a.com/?q=a%20b#h');
  assert.deepEqual(table('query-string-parser', { url: '?q=a+b&x=%E1%BA%A1' }), [['q', 'a b'], ['x', 'ạ']]);
  assert.equal(rows('chmod-calculator', { mode: 'rwxr-x---' }).Octal, '750');
  assert.match(first('semver-calculator', { version: '1.0.0-alpha.10', other: '1.0.0-alpha.9' }), />/);
  assert.match(first('semver-calculator', { version: '1.0.0+a', other: '1.0.0+b' }), /=/);
  assert.match(first('git-branch-name-generator', { title: 'Sửa lỗi đăng nhập!' }), /sua-loi-dang-nhap$/);
});

test('subnets and IP addresses', () => {
  const subnet = rows('subnet-calculator', { cidr: '10.1.2.3/20' });
  assert.equal(subnet.Network, '10.1.0.0/20');
  assert.equal(subnet.Broadcast, '10.1.15.255');
  assert.equal(subnet['Usable hosts'], '4,094');
  assert.equal(rows('subnet-calculator', { cidr: '10.0.0.0/31' })['Usable hosts'], '2');
  assert.equal(rows('subnet-calculator', { cidr: '0.0.0.0/0' })['Subnet mask'], '0.0.0.0');
  assert.deepEqual(table('ip-range-to-cidr', { first: '0.0.0.0', last: '255.255.255.255' }).map(([cidr]) => cidr), ['0.0.0.0/0']);
  assert.equal(rows('ip-address-converter', { address: '3232235777' }).IPv4, '192.168.1.1');
  // RFC 5952: the longest run of zeros is shortened, the first one on a tie.
  assert.equal(rows('ipv6-calculator', { cidr6: '2001:DB8:0:0:1:0:0:1' }).Compressed, '2001:db8::1:0:0:1');
  assert.equal(rows('ipv6-calculator', { cidr6: '2001:db8:0:1:1:1:1:1' }).Compressed, '2001:db8:0:1:1:1:1:1');
  fails('subnet-calculator', { cidr: '10.0.0.256/8' }, /./);
});

test('units and everyday maths', () => {
  assert.match(rows('length-converter', { value: '1', 'from-length-converter': 'mi' })['km · kilometre'], /^1\.609344$/);
  assert.equal(first('percentage-calculator', { a: '15', b: '240' }), '36');
  assert.equal(first('discount-calculator', { price: '100', off: '20', extra: '10' }), '72.00');
  assert.equal(rows('vat-calculator', { amount: '110', rate: '10', direction: 'gross' })['Before tax'], '100.00');
  assert.equal(first('fraction-calculator', { first: '1/3', second: '1/6' }), '1/2');
  assert.equal(first('gcd-lcm-calculator', { integers: '12 18' }), '6');
  assert.equal(first('prime-number-checker', { n: '91' }), 'No');
  assert.equal(first('factorial-calculator', { n: '25' }), '15511210043330985984000000');
  assert.equal(first('modulo-calculator', { dividend: '-17', divisor: '5' }), '3');
  assert.equal(first('roman-numeral-converter', { roman: 'MCMXCIV' }), '1,994'.replace(',', ''));
  fails('roman-numeral-converter', { roman: 'IIII' }, /./);
  const stats = rows('statistics-calculator', { numbers: '2 4 4 4 5 5 7 9' });
  assert.equal(stats['Mean (average)'], '5');
  assert.equal(stats['Standard deviation (population)'], '2');
  const words = rows('number-to-words', { amount: '1000015' });
  assert.equal(words.English, 'one million fifteen');
  assert.match(words.Vietnamese, /^một triệu (không trăm )?(linh )?mười lăm$/);
});

test('loans and growth match reference values', () => {
  const loan = rows('loan-calculator', { principal: '100000', rate: '6', years: '30' });
  assert.equal(loan['Monthly payment'], '599.55');
  assert.equal(rows('loan-calculator', { principal: '1200', rate: '0', years: '1' })['Monthly payment'], '100.00');
  assert.equal(table('loan-calculator', { principal: '100000', rate: '6', years: '30' }).at(-1)!.at(-1), '0.00');
  assert.equal(first('compound-interest-calculator', { start: '1000', rate: '12', years: '1' }), '1,126.83');
  assert.equal(first('cagr-calculator', { start: '100', end: '200', years: '1' }), '100%');
});

test('dates count calendar days across leap years and month ends', () => {
  assert.equal(first('date-difference-calculator', { from: '2024-02-28', to: '2024-03-01' }), '2');
  assert.equal(rows('add-days-calculator', { start: '2024-01-31', amount: '1', unit: 'months' })['ISO 8601'], '2024-02-29');
  const age = rows('age-calculator', { birth: '2000-02-29', on: '2025-02-28' });
  assert.equal(age.Age, '25 years');
  assert.equal(age['Days lived'], String((Date.UTC(2025, 1, 28) - Date.UTC(2000, 1, 29)) / 86_400_000).replace(/(\d)(\d{3})$/, '$1,$2'));
  assert.equal(first('week-number-calculator', { date: '2027-01-01' }), '2026-W53');
  assert.equal(first('week-number-calculator', { date: '2024-12-30' }), '2025-W01');
  fails('date-difference-calculator', { from: '2026-02-30', to: '2026-03-01' }, /./);
});

test('random values stay in range and draws without repeats are distinct', () => {
  const numbers = text('random-number-generator', { from: '1', to: '50', count: '50', unique: '1' })!.split(/[\s,]+/).map(Number);
  assert.deepEqual([...numbers].sort((a, b) => a - b), Array.from({ length: 50 }, (_, index) => index + 1));
  assert.match(text('nanoid-generator', {})!.split('\n')[0], /^[\w-]{21}$/);
  assert.match(text('secret-key-generator', {})!, /^[0-9a-f]{64}$/);
});
