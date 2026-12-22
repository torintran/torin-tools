import { InputError } from '../../shared/quick-tool/types.ts';

/** Bars as module widths, starting with a bar and alternating bar, space, bar… `tall` marks guard modules. */
export type Bars = { modules: string; text: string; guards?: readonly (readonly [number, number])[] };

const patterns128 = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
const expand = (widths: string) => [...widths].map((width, index) => (index % 2 ? '0' : '1').repeat(Number(width))).join('');

/** ISO/IEC 15417 with sets B and C: digit runs switch to C, which packs two digits into one symbol. */
export function code128(text: string): Bars {
  if (!/^[\x20-\x7e]+$/.test(text)) throw new InputError('Code 128 here takes plain English letters, digits and symbols.', 'Code 128 ở đây chỉ nhận chữ không dấu, số và ký hiệu.');
  if (text.length > 80) throw new InputError('Use up to 80 characters; longer codes do not scan well.', 'Tối đa 80 ký tự; mã dài hơn khó quét.');
  const digitsAt = (at: number) => /^\d*/.exec(text.slice(at))![0].length;
  let at = 0, inC = digitsAt(0) >= 4 || (text.length === 2 && digitsAt(0) === 2);
  const codes = [inC ? 105 : 104];
  while (at < text.length) {
    const run = digitsAt(at);
    if (inC) { if (run >= 2) { codes.push(Number(text.slice(at, at + 2))); at += 2; } else { codes.push(100); inC = false; } continue; }
    if (run >= 6 || (run >= 4 && at + run === text.length)) { if (run % 2) codes.push(text.charCodeAt(at++) - 32); codes.push(99); inC = true; continue; }
    codes.push(text.charCodeAt(at++) - 32);
  }
  codes.push(codes.reduce((sum, code, index) => sum + code * Math.max(1, index), 0) % 103, 106);
  return { modules: codes.map((code) => expand(patterns128[code])).join(''), text };
}

/** Nine elements each, wide ones as bits, bar first. */
const patterns39 = [0x034, 0x121, 0x061, 0x160, 0x031, 0x130, 0x070, 0x025, 0x124, 0x064, 0x109, 0x049, 0x148, 0x019, 0x118, 0x058, 0x00d, 0x10c, 0x04c, 0x01c, 0x103, 0x043, 0x142, 0x013, 0x112, 0x052, 0x007, 0x106, 0x046, 0x016, 0x181, 0x0c1, 0x1c0, 0x091, 0x190, 0x0d0, 0x085, 0x184, 0x0c4, 0x0a8, 0x0a2, 0x08a, 0x02a, 0x094];
const order39 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%*';
export function code39(input: string): Bars {
  const text = input.toUpperCase();
  if (!/^[\dA-Z\-. $/+%]+$/.test(text)) throw new InputError('Code 39 takes A–Z, 0–9 and - . space $ / + %.', 'Code 39 chỉ nhận A–Z, 0–9 và - . dấu cách $ / + %.');
  if (text.length > 48) throw new InputError('Use up to 48 characters.', 'Tối đa 48 ký tự.');
  return { modules: [...`*${text}*`].map((char) => { const bits = patterns39[order39.indexOf(char)].toString(2).padStart(9, '0'); return [...bits].map((wide, index) => (index % 2 ? '0' : '1').repeat(wide === '1' ? 3 : 1)).join(''); }).join('0'), text };
}

const widthsItf = ['00110', '10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010'];
export function itf(digits: string): Bars {
  let modules = '1010';
  for (let at = 0; at < digits.length; at += 2) for (let index = 0; index < 5; index++) modules += (widthsItf[Number(digits[at])][index] === '1' ? '111' : '1') + (widthsItf[Number(digits[at + 1])][index] === '1' ? '000' : '0');
  return { modules: modules + '11101', text: digits };
}

const left = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const flip = (bits: string) => bits.replace(/./g, (bit) => bit === '1' ? '0' : '1'), reverse = (bits: string) => [...bits].reverse().join('');
const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
/** GS1 check digit: weights 3 and 1 from the right. */
export const checkDigit = (digits: string) => String((10 - [...digits].reverse().reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 1 : 3), 0) % 10) % 10);
/** Adds a missing check digit, or refuses a wrong one. */
export function withCheck(input: string, length: number, name: string) {
  const digits = input.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits) || (digits.length !== length && digits.length !== length - 1)) throw new InputError(`${name} needs ${length - 1} digits, or ${length} with the check digit.`, `${name} cần ${length - 1} chữ số, hoặc ${length} nếu có số kiểm tra.`);
  const body = digits.slice(0, length - 1), check = checkDigit(body);
  if (digits.length === length && digits.at(-1) !== check) throw new InputError(`The check digit should be ${check}, not ${digits.at(-1)}.`, `Số kiểm tra phải là ${check}, không phải ${digits.at(-1)}.`);
  return body + check;
}
export function ean13(digits: string): Bars {
  const sides = parity[Number(digits[0])];
  return { modules: '101' + [...digits.slice(1, 7)].map((digit, index) => sides[index] === 'L' ? left[Number(digit)] : reverse(flip(left[Number(digit)]))).join('') + '01010' + [...digits.slice(7)].map((digit) => flip(left[Number(digit)])).join('') + '101', text: digits, guards: [[0, 3], [45, 50], [92, 95]] };
}
export function ean8(digits: string): Bars {
  return { modules: '101' + [...digits.slice(0, 4)].map((digit) => left[Number(digit)]).join('') + '01010' + [...digits.slice(4)].map((digit) => flip(left[Number(digit)])).join('') + '101', text: digits, guards: [[0, 3], [31, 36], [64, 67]] };
}

export function barcodeSvg({ modules, text, guards = [] }: Bars, { scale, height, showText, quiet = 10 }: { scale: number; height: number; showText: boolean; quiet?: number }) {
  const width = (modules.length + quiet * 2) * scale, extra = showText && guards.length ? 8 : 0, total = height + (showText ? 26 : 8) + 8;
  let path = '';
  for (const match of modules.matchAll(/1+/g)) {
    const tall = guards.some(([from, to]) => match.index >= from && match.index < to);
    path += `M${(match.index + quiet) * scale} 8h${match[0].length * scale}v${height + (tall ? extra : 0)}h-${match[0].length * scale}z`;
  }
  const label = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${total}" viewBox="0 0 ${width} ${total}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="${path}"/>${showText ? `<text x="${width / 2}" y="${height + 28}" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" letter-spacing="1.5">${label}</text>` : ''}</svg>`;
}
