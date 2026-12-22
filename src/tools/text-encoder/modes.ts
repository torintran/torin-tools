import { InputError, type Field, type L, type Mode, type Values } from '../../shared/quick-tool/types.ts';

const encoder = new TextEncoder();
function utf8(bytes: Uint8Array | number[]) {
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(bytes)); } catch {
    throw new InputError('These bytes are not valid UTF-8 text.', 'Các byte này không phải văn bản UTF-8 hợp lệ.');
  }
}

export const toBytes = (text: string, radix: number, width: number, separator = ' ') => Array.from(encoder.encode(text), (byte) => byte.toString(radix).padStart(width, '0')).join(separator);

/** Bytes written in base 2, 8, 10 or 16, separated by spaces, commas or prefixes; hex and binary may also run together. */
export function fromBytes(value: string, radix: 2 | 8 | 10 | 16, width: number) {
  const digits = { 2: '01', 8: '0-7', 10: '0-9', 16: '0-9a-f' }[radix];
  const tokens = value.toLowerCase().replace(/0x|\\x|0b|0o/g, ' ').split(/[\s,;:]+/).filter(Boolean);
  const bytes = tokens.flatMap((token) => {
    if (!new RegExp(`^[${digits}]+$`).test(token)) throw new InputError(`“${token.slice(0, 20)}” is not a byte in this format.`, `“${token.slice(0, 20)}” không phải byte ở định dạng này.`);
    if (radix === 10 || radix === 8 || token.length <= width) return [parseInt(token, radix)];
    if (token.length % width) throw new InputError(`Group digits by ${width}: this run has ${token.length}.`, `Cần nhóm ${width} chữ số: đoạn này có ${token.length}.`);
    return token.match(new RegExp(`.{${width}}`, 'g'))!.map((part) => parseInt(part, radix));
  });
  if (bytes.some((byte) => byte > 255)) throw new InputError('Each byte must be 0–255.', 'Mỗi byte phải trong khoảng 0–255.');
  return utf8(bytes);
}

const alphabet32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** RFC 4648 §6, with padding. */
export function base32Encode(text: string) {
  let bits = 0, buffer = 0, output = '';
  for (const byte of encoder.encode(text)) {
    buffer = (buffer << 8) | byte; bits += 8;
    while (bits >= 5) { bits -= 5; output += alphabet32[(buffer >>> bits) & 31]; buffer &= (1 << bits) - 1; }
  }
  if (bits) output += alphabet32[(buffer << (5 - bits)) & 31];
  return output + '='.repeat((8 - output.length % 8) % 8);
}
export function base32Decode(value: string) {
  const clean = value.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  let bits = 0, buffer = 0;
  const bytes: number[] = [];
  for (const char of clean) {
    const index = alphabet32.indexOf(char);
    if (index < 0) throw new InputError(`“${char}” is not a Base32 character (A–Z, 2–7).`, `“${char}” không phải ký tự Base32 (A–Z, 2–7).`);
    buffer = (buffer << 5) | index; bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((buffer >>> bits) & 255); buffer &= (1 << bits) - 1; }
  }
  if ([1, 3, 6].includes(clean.length % 8) || buffer) throw new InputError('This Base32 text is incomplete.', 'Chuỗi Base32 này bị thiếu.');
  return utf8(bytes);
}

export const toCodePoints = (text: string) => Array.from(text, (char) => 'U+' + char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ');
function codePoint(value: number) {
  if (value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) throw new InputError('A code point is outside Unicode.', 'Có mã nằm ngoài bảng Unicode.');
  return String.fromCodePoint(value);
}
export function fromCodePoints(value: string) {
  return value.split(/[\s,;]+/).filter(Boolean).map((token) => {
    const hex = /^(?:u\+|0x|\\u\{?|&#x)?([0-9a-f]{1,6})[};]?$/i.exec(token)?.[1];
    if (!hex) throw new InputError(`“${token.slice(0, 20)}” is not a code point such as U+0041.`, `“${token.slice(0, 20)}” không phải mã như U+0041.`);
    return codePoint(parseInt(hex, 16));
  }).join('');
}

/** JavaScript/JSON style: characters outside printable ASCII become \uXXXX (surrogate pairs for emoji). */
export const unicodeEscape = (text: string) => text.replace(/[^\x20-\x7e\n\r\t]/g, (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
export const unicodeUnescape = (text: string) => text.replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, (_match, braces, four, two) =>
  braces ? codePoint(parseInt(braces, 16)) : String.fromCharCode(parseInt(four ?? two, 16)));

export function jsonUnescape(value: string) {
  const trimmed = value.trim();
  const literal = /^"[\s\S]*"$/.test(trimmed) ? trimmed : '"' + value.replace(/\r?\n/g, '\\n').replace(/\t/g, '\\t') + '"';
  try { return JSON.parse(literal) as string; } catch {
    throw new InputError('This is not a valid JSON string. Check for a stray backslash or quote.', 'Chuỗi JSON không hợp lệ. Hãy kiểm tra dấu \\ hoặc dấu nháy thừa.');
  }
}
export const regexEscape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
export const rot13 = (text: string) => text.replace(/[a-z]/gi, (char) => { const base = char <= 'Z' ? 65 : 97; return String.fromCharCode((char.charCodeAt(0) - base + 13) % 26 + base); });

/** ITU-R M.1677-1 letters, figures and punctuation. */
const morse: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-',
  W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
  '.': '.-.-.-', ',': '--..--', ':': '---...', '?': '..--..', "'": '.----.', '-': '-....-', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '"': '.-..-.', '=': '-...-', '+': '.-.-.', '@': '.--.-.',
};
const fromMorse = new Map(Object.entries(morse).map(([char, code]) => [code, char]));
export const morseEncode = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'D').toUpperCase().split(/\r?\n/).map((line) =>
  line.trim().split(/\s+/).map((word) => Array.from(word, (char) => morse[char]).filter(Boolean).join(' ')).filter(Boolean).join(' / ')).join('\n');
export const morseDecode = (value: string) => value.replace(/[·•]/g, '.').replace(/[−–—_]/g, '-').split(/\r?\n/).map((line) => line.trim().split(/\s*[/|]\s*|\s{3,}/).map((word) =>
  word.split(/\s+/).filter(Boolean).map((code) => {
    const char = fromMorse.get(code);
    if (!char) throw new InputError(`“${code.slice(0, 20)}” is not a Morse code.`, `“${code.slice(0, 20)}” không phải mã Morse.`);
    return char;
  }).join('')).join(' ')).join('\n');

type Codec = readonly [id: string, name: L, run: (value: string, values: Values) => string, example: L];
const hello: L = ['Hello, world! 👋', 'Xin chào! 👋'];
const codecs: readonly Codec[] = [
  ['text-to-hex', ['Text → Hex', 'Văn bản → Hex'], (value) => toBytes(value, 16, 2), hello],
  ['hex-to-text', ['Hex → Text', 'Hex → Văn bản'], (value) => fromBytes(value, 16, 2), '48 65 6c 6c 6f'],
  ['text-to-binary', ['Text → Binary', 'Văn bản → Nhị phân'], (value) => toBytes(value, 2, 8), 'Hello'],
  ['binary-to-text', ['Binary → Text', 'Nhị phân → Văn bản'], (value) => fromBytes(value, 2, 8), '01001000 01101001'],
  ['text-to-octal', ['Text → Octal', 'Văn bản → Bát phân'], (value) => toBytes(value, 8, 3), 'Hello'],
  ['octal-to-text', ['Octal → Text', 'Bát phân → Văn bản'], (value) => fromBytes(value, 8, 3), '110 151'],
  ['text-to-ascii', ['Text → Byte codes', 'Văn bản → Mã byte'], (value) => toBytes(value, 10, 1), 'Hello'],
  ['ascii-to-text', ['Byte codes → Text', 'Mã byte → Văn bản'], (value) => fromBytes(value, 10, 3), '72 101 108 108 111'],
  ['text-to-unicode', ['Text → Code points', 'Văn bản → Mã Unicode'], toCodePoints, hello],
  ['unicode-to-text', ['Code points → Text', 'Mã Unicode → Văn bản'], fromCodePoints, 'U+0048 U+0069 U+1F44B'],
  ['base32-encoder', ['Base32 encode', 'Mã hóa Base32'], base32Encode, 'Hello'],
  ['base32-decoder', ['Base32 decode', 'Giải mã Base32'], base32Decode, 'JBSWY3DP'],
  ['unicode-escape', ['Unicode escape', 'Escape Unicode'], unicodeEscape, 'Tiếng Việt'],
  ['unicode-unescape', ['Unicode unescape', 'Bỏ escape Unicode'], unicodeUnescape, 'Ti\\u1ebfng Vi\\u1ec7t'],
  ['json-escape', ['JSON escape', 'Escape JSON'], (value, { quotes }) => quotes === '1' ? JSON.stringify(value) : JSON.stringify(value).slice(1, -1), 'She said "hi"\nC:\\temp'],
  ['json-unescape', ['JSON unescape', 'Bỏ escape JSON'], jsonUnescape, 'She said \\"hi\\"\\nC:\\\\temp'],
  ['regex-escape', ['Regex escape', 'Escape regex'], regexEscape, 'Price (USD): $5.00?'],
  ['rot13', ['ROT13', 'ROT13'], rot13, 'Hello'],
  ['morse-code-translator', ['Text → Morse', 'Văn bản → Morse'], morseEncode, 'SOS help'],
  ['morse-code-decoder', ['Morse → Text', 'Morse → Văn bản'], morseDecode, '... --- ... / .... . .-.. .--.'],
];
const input = (example?: L): Field => ({ id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Type or paste here…', 'Gõ hoặc dán vào đây…'], example });
const quotes: Field = { id: 'quotes', kind: 'check', label: ['Add surrounding quotes', 'Thêm dấu nháy bao ngoài'], initial: '1' };

export const modes: readonly Mode[] = [
  { id: 'text-encoder', fields: [{ id: 'codec', kind: 'select', label: ['Conversion', 'Kiểu chuyển đổi'], options: codecs.map(([id, name]) => [id, name] as const) }, input('Hello')],
    run: (values) => ({ text: codecs.find(([id]) => id === values.codec)![2](values.text, { quotes: '1' }) }) },
  ...codecs.map(([id, , run, example]): Mode => ({ id, fields: id === 'json-escape' ? [input(example), quotes] : [input(example)], run: (values) => ({ text: run(values.text, values) }) })),
];
