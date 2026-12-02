/**
 * Whole numbers of any size (BigInt) in bases 2–36. Input may use 0x, 0o, 0b prefixes, a leading minus,
 * and _ or spaces between digits. Negative numbers can also be shown in two's complement at a fixed width.
 */
export const maxDigits = 4096;
export const widths = [8, 16, 32, 64, 128] as const;
export type Width = typeof widths[number];
const digitChars = '0123456789abcdefghijklmnopqrstuvwxyz';

export type BaseErrorCode = 'empty' | 'tooLong' | 'digit' | 'fraction' | 'base';

export class BaseInputError extends Error {
  constructor(readonly code: BaseErrorCode, readonly index?: number, readonly char?: string) {
    super(code);
    this.name = 'BaseInputError';
  }
}

const prefixes: Record<string, number> = { '0x': 16, '0o': 8, '0b': 2 };

/** Reads `input` in `base`, or by its prefix when `base` is 'auto' (no prefix means decimal). */
export function parseNumber(input: string, base: number | 'auto'): { value: bigint; base: number } {
  const text = input.trim();
  if (!text) throw new BaseInputError('empty');
  if (base !== 'auto' && (!Number.isInteger(base) || base < 2 || base > 36)) throw new BaseInputError('base');
  let at = 0;
  let negative = false;
  if (text[0] === '-' || text[0] === '+') { negative = text[0] === '-'; at = 1; }
  let radix = base === 'auto' ? 10 : base;
  const prefix = text.slice(at, at + 2).toLowerCase();
  if (prefixes[prefix] && (base === 'auto' || base === prefixes[prefix])) { radix = prefixes[prefix]; at += 2; }
  let value = 0n;
  let digits = 0;
  const big = BigInt(radix);
  for (let index = at; index < text.length; index++) {
    const char = text[index];
    if (char === '_' || char === ' ') continue;
    if (char === '.' || char === ',') throw new BaseInputError('fraction', index, char);
    const digit = digitChars.indexOf(char.toLowerCase());
    if (digit < 0 || digit >= radix) throw new BaseInputError('digit', index, char);
    if (++digits > maxDigits) throw new BaseInputError('tooLong');
    value = value * big + BigInt(digit);
  }
  if (!digits) throw new BaseInputError('empty');
  return { value: negative ? -value : value, base: radix };
}

export function formatNumber(value: bigint, base: number, group = 0) {
  const negative = value < 0n;
  let digits = (negative ? -value : value).toString(base).toUpperCase();
  if (group > 0) digits = groupDigits(digits, group);
  return (negative ? '-' : '') + digits;
}

function groupDigits(digits: string, size: number) {
  const parts: string[] = [];
  for (let end = digits.length; end > 0; end -= size) parts.unshift(digits.slice(Math.max(0, end - size), end));
  return parts.join(' ');
}

/** The bits of `value` in `width`-bit two's complement, or undefined when it does not fit. */
export function twosComplement(value: bigint, width: Width): bigint | undefined {
  const size = BigInt(width);
  const min = -(1n << (size - 1n));
  const max = (1n << size) - 1n;
  if (value < min || value > max) return undefined;
  return value < 0n ? (1n << size) + value : value;
}

/** Pads to the width's digit count for base 2 or 16. */
export function formatBits(bits: bigint, base: 2 | 16, width: Width, group: boolean) {
  const length = base === 2 ? width : width / 4;
  const digits = bits.toString(base).toUpperCase().padStart(length, '0');
  return group ? groupDigits(digits, base === 2 ? 4 : 2) : digits;
}

export function bitLength(value: bigint) {
  const magnitude = value < 0n ? -value : value;
  return magnitude === 0n ? 0 : magnitude.toString(2).length;
}
