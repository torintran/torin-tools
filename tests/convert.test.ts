import assert from 'node:assert/strict';
import test from 'node:test';
import { convertData, ConvertError, type ConvertOptions } from '../src/tools/json-yaml-csv-converter/convert.ts';

const base: ConvertOptions = { from: 'json', to: 'yaml', indent: 2, csvDelimiter: 'auto', outDelimiter: 'comma', header: true, types: true };
const convert = (input: string, options: Partial<ConvertOptions>) => convertData(input, { ...base, ...options });
const codes = (input: string, options: Partial<ConvertOptions>) => convert(input, options).warnings.map(({ code }) => code);
const failure = (input: string, options: Partial<ConvertOptions>) => {
  try { convert(input, options); } catch (error) { if (error instanceof ConvertError) return [error.code, error.line, error.column]; throw error; }
  return undefined;
};

test('JSON to YAML and back', () => {
  const yaml = convert('{"name":"Ada","tags":["a","b"],"n":null}', {}).output;
  assert.equal(yaml, 'name: Ada\ntags:\n  - a\n  - b\nn: null\n');
  assert.equal(convert(yaml, { from: 'yaml', to: 'json' }).output, '{\n  "name": "Ada",\n  "tags": [\n    "a",\n    "b"\n  ],\n  "n": null\n}');
  assert.equal(convert('{"a":{"b":1}}', { indent: 4 }).output, 'a:\n    b: 1\n');
});

test('JSON to CSV flattens nested objects into dotted columns, with RFC 4180 quoting', () => {
  const { output, warnings } = convert('[{"a":1,"b":{"c":"x,y"}},{"a":2,"d":"say \\"hi\\""}]', { to: 'csv' });
  assert.equal(output, 'a,b.c,d\r\n1,"x,y",\r\n2,,"say ""hi"""');
  assert.deepEqual(warnings.map(({ code }) => code), ['mixedKeys']);
  assert.equal(convert('[[1,2],[3,4]]', { to: 'csv' }).output, '1,2\r\n3,4');
  assert.equal(convert('{"a":[1,2]}', { to: 'csv' }).output, 'a\r\n"[1,2]"');
  assert.equal(convert('[{"a":1}]', { to: 'csv', outDelimiter: 'semicolon', header: false }).output, '1');
});

test('CSV to JSON detects the delimiter, nests dotted headers and keeps leading zeros and long IDs as text', () => {
  const result = convert('\uFEFFid;zip;user.name;ok;big\n1;007;Ada;true;12345678901234567890\n', { from: 'csv', to: 'json' });
  assert.equal(result.delimiter, 'semicolon');
  assert.deepEqual(JSON.parse(result.output), [{ id: 1, zip: '007', user: { name: 'Ada' }, ok: true, big: '12345678901234567890' }]);
  assert.deepEqual(JSON.parse(convert('a\tb\n1\t2', { from: 'csv', to: 'json', types: false }).output), [{ a: '1', b: '2' }]);
  assert.deepEqual(JSON.parse(convert('a,b\n1,2', { from: 'csv', to: 'json', header: false }).output), [['a', 'b'], [1, 2]]);
  assert.deepEqual(JSON.parse(convert('a,"b\nc"\n1,"x ""y"""', { from: 'csv', to: 'json' }).output), [{ a: 1, 'b\nc': 'x "y"' }]);
});

test('warns about YAML 1.1 booleans, leading zeros, big numbers, comments, aliases and multiple documents', () => {
  assert.deepEqual(codes('# note\nx: yes\nzip: 012\nbig: 12345678901234567890\nref: &r {k: 1}\nuse: *r\n---\ny: 2', { from: 'yaml', to: 'json' }),
    ['comments', 'aliases', 'precision', 'yamlBoolean', 'leadingZero', 'multiDoc']);
  assert.equal(JSON.parse(convert('x: yes\ny: on', { from: 'yaml', to: 'json' }).output).x, 'yes');
  assert.deepEqual(codes('{"n": 12345678901234567890}', {}), ['precision']);
  assert.deepEqual(codes('[{"f":"=SUM(A1)"},{"f":"-5"}]', { to: 'csv' }), ['formula']);
  assert.deepEqual(codes('a,b\n1\n2,3', { from: 'csv', to: 'json' }), ['csvRows']);
});

test('errors carry line and column', () => {
  assert.deepEqual(failure('{"a":\n 1 2}', {}), ['json', 2, 4]);
  assert.deepEqual(failure('a: [1, 2\nb: 3', { from: 'yaml', to: 'json' })?.slice(0, 2), ['yaml', 2]);
  assert.deepEqual(failure('a,b\n"1,2', { from: 'csv', to: 'json' }), ['csv', 2, undefined]);
  assert.deepEqual(failure('  ', {}), ['empty', undefined, undefined]);
});

test('refuses YAML alias bombs', () => {
  const bomb = 'a: &a ["x","x","x","x","x","x","x","x","x"]\nb: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a]\nc: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b]\nd: &d [*c,*c,*c,*c,*c,*c,*c,*c,*c]\ne: &e [*d,*d,*d,*d,*d,*d,*d,*d,*d]\nf: [*e,*e,*e,*e,*e,*e,*e,*e,*e]';
  assert.equal(failure(bomb, { from: 'yaml', to: 'json' })?.[0], 'aliasLimit');
});
