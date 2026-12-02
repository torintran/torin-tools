import assert from 'node:assert/strict';
import test from 'node:test';
import { contrastLevel, contrastRatio, formatColor, parseColor } from '../src/tools/color-converter/color.ts';
import { BaseInputError, formatBits, formatNumber, parseNumber, twosComplement } from '../src/tools/number-base-converter/base.ts';
import { makeQr, maxBytes, QrInputError, qrSvg } from '../src/tools/qr-code-generator/qr.ts';

const baseError = (input: string, base: number | 'auto' = 'auto') => {
  try { parseNumber(input, base); } catch (error) { return [(error as BaseInputError).code, (error as BaseInputError).index]; }
  return undefined;
};

test('number base: prefixes, separators, any size', () => {
  assert.deepEqual(parseNumber('0xFF', 'auto'), { value: 255n, base: 16 });
  assert.deepEqual(parseNumber('-0b1010', 'auto'), { value: -10n, base: 2 });
  assert.deepEqual(parseNumber('0o777', 'auto'), { value: 511n, base: 8 });
  assert.deepEqual(parseNumber('1_000 000', 10), { value: 1000000n, base: 10 });
  assert.deepEqual(parseNumber('zz', 36), { value: 1295n, base: 36 });
  assert.deepEqual(parseNumber('0xff', 16), { value: 255n, base: 16 });
  const big = parseNumber('340282366920938463463374607431768211456', 10).value;
  assert.equal(formatNumber(big, 16), '100000000000000000000000000000000');
  assert.equal(formatNumber(255n, 2, 4), '1111 1111');
  assert.equal(formatNumber(1234567n, 10, 3), '1 234 567');
});

test('number base: errors point at the digit', () => {
  assert.deepEqual(baseError('12a'), ['digit', 2]);
  assert.deepEqual(baseError('0b102'), ['digit', 4]);
  assert.deepEqual(baseError('1.5'), ['fraction', 1]);
  assert.deepEqual(baseError('0x'), ['empty', undefined]);
  assert.deepEqual(baseError('1'.repeat(4097)), ['tooLong', undefined]);
});

test("number base: two's complement", () => {
  assert.equal(formatBits(twosComplement(-1n, 8)!, 2, 8, false), '11111111');
  assert.equal(formatBits(twosComplement(-128n, 8)!, 16, 8, false), '80');
  assert.equal(formatBits(twosComplement(-42n, 32)!, 16, 32, true), 'FF FF FF D6');
  assert.equal(twosComplement(-129n, 8), undefined);
  assert.equal(twosComplement(256n, 8), undefined);
});

test('color: parses every CSS Color 4 form', () => {
  const hex = (input: string) => formatColor(parseColor(input).color).hex;
  assert.equal(hex('#0f0'), '#00FF00');
  assert.equal(hex('#ff000080'), '#FF000080');
  assert.equal(hex('rebeccapurple'), '#663399');
  assert.equal(hex('rgb(255, 0, 0)'), '#FF0000');
  assert.equal(hex('rgb(100% 50% 0% / 50%)'), '#FF800080');
  assert.equal(hex('hsl(120deg 100% 25%)'), '#008000');
  assert.equal(hex('hsl(0.5turn, 50%, 50%)'), '#40BFBF');
  assert.equal(hex('hwb(0 0% 0%)'), '#FF0000');
  assert.equal(hex('oklch(62.8% 0.2577 29.23)'), '#FF0000');
  assert.equal(hex('transparent'), '#00000000');
  assert.equal(parseColor('oklch(70% 0.4 150)').clipped, true);
  assert.throws(() => parseColor('rgb(1 2)'));
  assert.throws(() => parseColor('nope'));
});

test('color: output in each format, gray hue is none', () => {
  assert.deepEqual(formatColor(parseColor('#663399').color), {
    hex: '#663399', rgb: 'rgb(102 51 153)', hsl: 'hsl(270 50% 40%)', hwb: 'hwb(270 20% 40%)', oklch: 'oklch(44.03% 0.1603 303.4)', cmyk: 'cmyk(33% 67% 0% 40%)',
  });
  assert.equal(formatColor(parseColor('gray').color).hsl, 'hsl(none 0% 50.2%)');
  assert.equal(formatColor(parseColor('oklch(62.8% 0.2577 29.23)').color).hsl, 'hsl(0 100% 50%)');
});

test('color: WCAG contrast', () => {
  assert.equal(contrastRatio({ r: 1, g: 1, b: 1 }, { r: 0, g: 0, b: 0 }), 21);
  assert.equal(contrastRatio({ r: 1, g: 1, b: 1 }, parseColor('#767676').color).toFixed(2), '4.54');
  assert.equal(contrastLevel(4.54), 'aa');
  assert.equal(contrastLevel(3.1), 'aaLarge');
  assert.equal(contrastLevel(7), 'aaa');
  assert.equal(contrastLevel(2), 'fail');
});

test('QR: version grows with content and stops at the version 40 limit', () => {
  const small = makeQr('https://example.com', 'M');
  assert.equal(small.version, 2);
  assert.equal(small.size, 25);
  assert.equal(makeQr('x'.repeat(maxBytes.L), 'L').version, 40);
  assert.throws(() => makeQr('é'.repeat(637), 'H'), (error) => error instanceof QrInputError && error.bytes === 1274 && error.max === 1273);
  assert.throws(() => makeQr('', 'M'), QrInputError);
  const svg = qrSvg(small, { margin: 4, foreground: '#000000', background: '#FFFFFF', pixels: 256 });
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="256" height="256" viewBox="0 0 33 33"/);
  assert.match(svg, /<path fill="#000000" d="M4 4h7v1h-7z/);
});
