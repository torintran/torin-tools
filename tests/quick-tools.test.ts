import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { categories } from '../src/app/categories.ts';
import type { Json } from '../src/tools/json-validator/modes.ts';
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
/** Modes that work on files (src/shared/file-tool); tests/file-tools.test.ts and the browser tests cover them. */
const fileModes = new Set(quick.filter(({ tool }) => /file-tool/.test(readFileSync(new URL(tool.id + '/view.tsx', root), 'utf8'))).flatMap(({ modes }) => modes.map(({ id }) => id)));
const english = createContext('en');

function run(id: string, values: Record<string, string> = {}): Output {
  const mode = allModes.get(id)!;
  const output = runMode(mode, { ...initialValues(mode), ...values }, english);
  assert.ok(output && !(output instanceof Promise), id + ' gave no result');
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

test('every mode is quiet while empty and its example works in both languages', async () => {
  for (const [id, mode] of allModes) {
    if (fileModes.has(id)) continue;
    for (const locale of ['en', 'vi'] as const) {
      const context = createContext(locale);
      await runMode(mode, initialValues(mode), context);
      const output = await runMode(mode, { ...initialValues(mode), ...exampleValues(mode, locale) }, context);
      assert.ok(output && (output.text || output.html || output.svg || output.sound || output.preview || output.rows?.length || output.table?.rows.length), `${id} (${locale})`);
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

/** Result of an asynchronous mode. */
const settle = async (id: string, values: Record<string, string>) => {
  const mode = allModes.get(id)!;
  return (await runMode(mode, { ...initialValues(mode), ...values }, english))!;
};

test('CSV tools keep quoted cells and report broken rows', () => {
  assert.equal(text('csv-to-tsv', { text: 'a,b\n"x, y","1\n2"' }), 'a\tb\nx, y\t"1\n2"');
  assert.equal(text('tsv-to-csv', { text: 'a\tb\nx, y\t2' }), 'a,b\n"x, y",2');
  assert.equal(table('csv-validator', { text: 'id,name\n1,Ana\n2' }).length, 1);
  assert.equal(table('csv-analyzer', { text: 'n,s\n1,a\n3,' })[1][3], '1');
  assert.match(text('csv-to-markdown-table', { text: 'a\nx|y' })!, /x\\\|y/);
});

test('XML and Markdown', () => {
  assert.match(text('xml-formatter', { xml: '<a><b x="1>2"/><![CDATA[<c>]]></a>' })!, /<!\[CDATA\[<c>\]\]>/);
  for (const xml of ['<a><b></a>', '<a x=1/>', '<a/><b/>', '<a>&nope;</a>', '<a x="1" x="2"/>']) fails('xml-formatter', { xml }, /./);
  const preview = run('markdown-preview', { text: '<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) ![y](data:text/html,z)\n\n<script>alert(1)</script>' }).html!;
  assert.doesNotMatch(preview, /<script|<img|href="javascript/i);
  assert.match(preview, /&lt;script/);
});

test('cURL commands with shell quoting become code', () => {
  assert.match(text('curl-to-python', { text: `curl 'https://a.test/x' -d 'it'\\''s=1' -u me:pw` })!, /it's=1/);
  assert.match(text('curl-to-fetch', { text: 'curl -X DELETE "https://a.test/x?y=1" --compressed' })!, /method: 'DELETE'/);
  fails('curl-to-fetch', { text: 'wget x' }, /./);
});

test('regex tools', async () => {
  assert.equal((await settle('regex-extractor', { pattern: '(\\w+)@', text: 'a@x b@y a@z', group: '1', unique: '1' })).text, 'a\nb');
  assert.equal((await settle('regex-splitter', { pattern: '\\s*;\\s*', text: 'a ; b;c' })).text, 'a\nb\nc');
  await assert.rejects(settle('regex-extractor', { pattern: '(', text: 'a' }), InputError);
  const { library } = await import('../src/tools/regex-extractor/library.ts');
  for (const [name, pattern, example] of library) assert.match(example, new RegExp(pattern, 'mu'), String(name));
});

test('encryption round-trips, and a wrong password or changed text is refused', async () => {
  const sealed = (await settle('encrypt-text', { password: 'tèa', text: 'Bí mật 🐉' })).text!;
  assert.equal((await settle('decrypt-text', { password: 'tèa', sealed })).text, 'Bí mật 🐉');
  await assert.rejects(settle('decrypt-text', { password: 'tea', sealed }), InputError);
  const changed = Buffer.from(sealed, 'base64');
  changed[changed.length - 1] ^= 1;
  await assert.rejects(settle('decrypt-text', { password: 'tèa', sealed: changed.toString('base64') }), InputError);
  // A message made by the first release must always open.
  assert.equal((await settle('decrypt-text', exampleValues(allModes.get('decrypt-text')!, 'en'))).text, 'Meet at 7 pm.');
});

test('TOTP matches RFC 6238 appendix B', async () => {
  const { decodeSecret, totp } = await import('../src/tools/totp-generator/totp.ts');
  const key = (length: number) => new TextEncoder().encode('1234567890'.repeat(7).slice(0, length));
  for (const [time, sha1, sha256, sha512] of [[59, '94287082', '46119246', '90693936'], [1111111109, '07081804', '68084774', '25091201'], [20000000000, '65353130', '77737706', '47863826']] as const) {
    assert.equal(totp(key(20), time, { digits: 8 }), sha1);
    assert.equal(totp(key(32), time, { digits: 8, algorithm: 'SHA256' }), sha256);
    assert.equal(totp(key(64), time, { digits: 8, algorithm: 'SHA512' }), sha512);
  }
  assert.deepEqual(decodeSecret('GEZD GNBV-gy3tqojq===='), key(10));
});

test('generated keys are usable and the SSH line carries the same key', async () => {
  const { createPublicKey, sign, verify } = await import('node:crypto');
  for (const id of ['key-pair-generator', 'rsa-key-generator']) {
    const [secret, open] = (await settle(id, {})).text!.split('\n\n');
    const algorithm = id === 'rsa-key-generator' ? 'sha256' : null, data = Buffer.from('x');
    assert.ok(verify(algorithm, data, createPublicKey(open), sign(algorithm, data, secret)), id);
  }
  const ssh = await settle('ssh-key-generator', { comment: 'me@laptop' });
  const line = ssh.rows![0][1], blob = Buffer.from(line.split(' ')[1], 'base64');
  assert.match(line, /^ssh-ed25519 \S+ me@laptop$/);
  assert.ok(Buffer.from(ssh.text!.split('\n').slice(1, -2).join(''), 'base64').includes(blob.subarray(-32)));
});

test('redaction, thread splitting and social counts', async () => {
  assert.equal(text('text-redactor', { text: 'a@b.co a@b.co c@d.co 4242424242424242 1234567890123', style: 'number' })!.slice(0, 35), '[EMAIL-1] [EMAIL-1] [EMAIL-2] [CARD');
  assert.equal(text('text-redactor', { text: 'on 2026-12-22, version 1.2.3' }), 'on 2026-12-22, version 1.2.3');
  const { countX, splitThread } = await import('../src/tools/social-character-counter/modes.ts');
  assert.equal(countX('a https://example.com/very/long/link 👨‍👩‍👧 Việt'), 1 + 1 + 23 + 1 + 2 + 1 + 5); // ệ is outside X's single-weight ranges.
  const words = 'Xin chào các bạn, hôm nay trời đẹp. '.repeat(60) + 'x'.repeat(700), parts = splitThread(words, 280, true, countX);
  assert.ok(parts.every((part) => countX(part) <= 280));
  assert.equal(parts.map((part) => part.replace(/ \d+\/\d+$/, '')).join('').replace(/\s/g, ''), words.replace(/\s/g, ''));
});

test('time zones handle clock changes', async () => {
  const { fromWallTime, offsetAt } = await import('../src/tools/time-zone-converter/zones.ts');
  const at = (value: string, zone = 'America/New_York') => { const { time, problem } = fromWallTime(value, zone); return [new Date(time).toISOString().slice(0, 16), problem]; };
  assert.deepEqual(at('2026-07-01T12:00'), ['2026-07-01T16:00', undefined]);
  assert.deepEqual(at('2026-11-01T01:30'), ['2026-11-01T05:30', 'twice']);
  assert.deepEqual(at('2026-03-08T02:30'), ['2026-03-08T07:30', 'skipped']);
  assert.deepEqual(at('2026-12-22T09:00', 'Asia/Ho_Chi_Minh'), ['2026-12-22T02:00', undefined]);
  assert.equal(offsetAt(0, 'Asia/Kolkata'), 330);
});

test('JSONPath follows RFC 9535 examples', async () => {
  const { queryJson } = await import('../src/tools/json-validator/jsonpath.ts');
  const store: Json = { store: { book: [{ category: 'reference', price: 8.95 }, { category: 'fiction', price: 12.99 }, { category: 'fiction', isbn: '0-553', price: 8.99 }, { category: 'fiction', isbn: '0-395', price: 22.99 }], bicycle: { color: 'red', price: 399 } } };
  const paths = (query: string) => queryJson(store, query).map(({ path }) => path.replaceAll("['store']['book']", '#').replace('$', ''));
  assert.deepEqual(paths('$.store.book[-1]'), ['#[3]']);
  assert.deepEqual(paths('$..book[0,1]'), ['#[0]', '#[1]']);
  assert.deepEqual(paths('$..book[:2]'), ['#[0]', '#[1]']);
  assert.deepEqual(paths('$..book[::-2]'), ['#[3]', '#[1]']);
  assert.deepEqual(paths('$..book[?@.isbn]'), ['#[2]', '#[3]']);
  assert.deepEqual(paths("$..book[?@.price<10 && @.category=='fiction']"), ['#[2]']);
  assert.deepEqual(paths('$.store.book[?(@.price > 10 || !@.isbn)]'), ['#[0]', '#[1]', '#[3]']);
  assert.equal(queryJson(store, '$..price').length, 5);
  for (const query of ['store', '$.', '$[', '$.a[?]', '$ x']) assert.throws(() => queryJson(store, query), InputError, query);
});

test('scientific calculator, amounts and percentiles', async () => {
  const { evaluate } = await import('../src/tools/statistics-calculator/expression.ts');
  for (const [source, result] of [['-2^2', -4], ['2^3^2', 512], ['2(3+4)', 14], ['sin(30)', .5], ['cos(90)', 0], ['5!', 120], ['50%*8', 4], ['log(1000)', 3], ['log(8, 2)', 3], ['-7 mod 3', 2], ['2pi/tau', 1], ['sqrt 16 + 1', 5], ['1e3 + 1', 1001], ['max(1, 5, 3)', 5]] as const)
    assert.ok(Math.abs(evaluate(source, true) - result) < 1e-12, source);
  for (const source of ['2 +', '(1', 'foo(2)', 'sqrt(-1)', '1/0*0', '(-1)!', 'constructor(1)']) assert.throws(() => evaluate(source, true), InputError, source);
  assert.equal(rows('amount-in-words', { amount: '1,000,001.01' }).English, 'One million one US dollars and one cent');
  assert.equal(rows('amount-in-words', { amount: '1500000', currency: 'VND' }).Vietnamese, 'Một triệu năm trăm nghìn đồng chẵn');
  assert.equal(first('percentile-calculator', { numbers: '1 2 3 4 5', percent: '90' }), '4.6');
});

test('SVG optimizer keeps the drawing and drops editor data', async () => {
  const { roundNumbers, optimizeSvg, toJsx } = await import('../src/tools/svg-optimizer/svg.ts');
  // Glued arc flags and numbers that share a dot must stay separate.
  assert.equal(roundNumbers('a1 1 0 01.55555.44444', 2), 'a1 1 0 01.56.44');
  assert.equal(roundNumbers('1.0004.5 2.99999 -.00001', 2), '1.0.5 2.99999 -.0');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><defs><linearGradient id="g"/></defs><g id="x"><path class="a" stroke-width="2" style="fill-rule: evenodd" fill="url(#g)" d="M 1.00000 2 L 3 -4"/></g></svg>';
  const small = optimizeSvg(svg, 2, true);
  assert.match(small, /id="g"/);
  assert.doesNotMatch(small, /id="x"/);
  assert.match(small, /d="M1 2L3-4"/);
  assert.match(toJsx(svg, 'Icon', false), /className="a" strokeWidth="2" style=\{\{ fillRule: "evenodd" \}\}/);
});

test('timers and user agents', async () => {
  const { formatClock, phaseKind } = await import('../src/tools/stopwatch/time.ts');
  assert.equal(formatClock(3_909_429, true), '1:05:09.42');
  assert.equal(formatClock(59_001), '01:00');
  assert.deepEqual(Array.from({ length: 8 }, (_, phase) => phaseKind(phase)), ['work', 'short', 'work', 'short', 'work', 'short', 'work', 'long']);
  const { parseUserAgent } = await import('../src/tools/browser-info/user-agent.ts');
  const edge = parseUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70');
  assert.deepEqual([edge.browser, edge.system, edge.engine, edge.device], ['Edge', 'Windows', 'Blink', 'computer']);
  assert.equal(parseUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)').device, 'bot');
  assert.equal(parseUserAgent('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36').device, 'phone');
});

test('colors: contrast, simulation and palettes', async () => {
  assert.equal(first('contrast-checker', { text: '#767676', background: '#ffffff' }), '4.54:1');
  const fixed = rows('contrast-checker', { text: '#999999', background: '#ffffff' })['Closest text color that passes AA'];
  assert.ok(parseFloat(first('contrast-checker', { text: fixed, background: '#ffffff' })) >= 4.5);
  const { simulate } = await import('../src/tools/color-palette-generator/palette.ts');
  for (const kind of ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const) {
    const { r, g, b } = simulate({ r: .5, g: .5, b: .5 }, kind);
    assert.ok([r, g, b].every((channel) => Math.abs(channel - .5) < .002), kind + ' keeps gray');
  }
  fails('contrast-checker', { text: 'nope' }, /not a color/);
});

test('barcodes: check digits, encodings and refusals', async () => {
  const { checkDigit, code128, ean13 } = await import('../src/tools/barcode-generator/barcode.ts');
  assert.equal(checkDigit('590123412345'), '7');
  assert.equal(checkDigit('03600029145'), '2');
  assert.equal(ean13('5901234123457').modules, '10100010110100111011001100100110111101001110101010110011011011001000010101110010011101000100101');
  // Set C start, 12 34, check 82, stop.
  assert.equal(code128('1234').modules, '11010011100' + '10110011100' + '10001011000' + code128('1234').modules.slice(33));
  assert.equal(code128('1234').modules.length, 11 * 4 + 13);
  fails('ean-barcode-generator', { digits: '5901234123450' }, /should be 7/);
  fails('barcode-generator', { text: 'mã vạch' }, /Code 128/);
});

test('QR content escapes reserved characters', () => {
  assert.equal(text('wifi-qr-code-generator', { ssid: 'a;b', password: 'p:"\\' }), 'WIFI:T:WPA;S:a\\;b;P:p\\:\\"\\\\;;');
  assert.match(text('vcard-qr-code-generator', { first: 'Ana', last: 'Lê, Jr' })!, /N:Lê\\, Jr;Ana;;;/);
  assert.equal(text('email-qr-code-generator', { mail: 'a@b.co', subject: 'x & y' }), 'mailto:a@b.co?subject=x%20%26%20y');
});

test('invoice totals are exact in the currency', async () => {
  const { formatMoney, totals } = await import('../src/tools/invoice-generator/document.ts');
  const base = { discount: '', tax: '', shipping: '', paid: '', currency: 'USD' }, item = (quantity: string, price: string) => ({ description: '', date: '', quantity, price });
  assert.equal(totals({ ...base, items: [item('3', '0.1'), item('1', '1.005')] }, 'priced').total, 131n);
  const full = totals({ ...base, items: [item('2', '50')], discount: '10', tax: '8.25', shipping: '5', paid: '20' }, 'priced');
  assert.deepEqual([full.subtotal, full.discount, full.tax, full.total, full.due], [10000n, 1000n, 743n, 10243n, 8243n]);
  assert.equal(totals({ ...base, currency: 'VND', items: [item('1.5', '333')] }, 'priced').total, 500n);
  assert.equal(formatMoney(12345678901234567890n, 'USD', 2, 'en'), '$123,456,789,012,345,678.90');
  assert.throws(() => totals({ ...base, items: [item('1', 'x')] }, 'priced'), InputError);
  assert.equal(first('billable-hours-calculator', { hours: '1.5 a\n22:30-00:15\n0:10', rate: '60', round: '15' }), '210.00');
});
