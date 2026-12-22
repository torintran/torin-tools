import type { Field, Mode } from '../../shared/quick-tool/types.ts';

/** Start code points of A–Z, a–z and 0–9 in a Unicode block, plus letters that live outside it. */
type Alphabet = { upper?: number; lower?: number; digit?: number; except?: Record<string, string> };
const alphabets = {
  bold: { upper: 0x1d400, lower: 0x1d41a, digit: 0x1d7ce },
  italic: { upper: 0x1d434, lower: 0x1d44e, except: { h: 'ℎ' } },
  boldItalic: { upper: 0x1d468, lower: 0x1d482 },
  sansBold: { upper: 0x1d5d4, lower: 0x1d5ee, digit: 0x1d7ec },
  sansItalic: { upper: 0x1d608, lower: 0x1d622 },
  sansBoldItalic: { upper: 0x1d63c, lower: 0x1d656 },
  script: { upper: 0x1d49c, lower: 0x1d4b6, except: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' } },
  boldScript: { upper: 0x1d4d0, lower: 0x1d4ea },
  fraktur: { upper: 0x1d504, lower: 0x1d51e, except: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' } },
  boldFraktur: { upper: 0x1d56c, lower: 0x1d586 },
  doubleStruck: { upper: 0x1d538, lower: 0x1d552, digit: 0x1d7d8, except: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' } },
  monospace: { upper: 0x1d670, lower: 0x1d68a, digit: 0x1d7f6 },
  circled: { upper: 0x24b6, lower: 0x24d0, except: { 0: '⓪', 1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤', 6: '⑥', 7: '⑦', 8: '⑧', 9: '⑨' } },
  circledDark: { upper: 0x1f150 }, squared: { upper: 0x1f130 }, squaredDark: { upper: 0x1f170 },
  fullwidth: { upper: 0xff21, lower: 0xff41, digit: 0xff10 },
} as const satisfies Record<string, Alphabet>;
type AlphabetName = keyof typeof alphabets;

function mapLetter(char: string, alphabet: Alphabet) {
  const special = alphabet.except?.[char];
  if (special) return special;
  const code = char.charCodeAt(0);
  if (char >= 'A' && char <= 'Z' && alphabet.upper) return String.fromCodePoint(alphabet.upper + code - 65);
  if (char >= 'a' && char <= 'z') return alphabet.lower ? String.fromCodePoint(alphabet.lower + code - 97) : alphabet.upper ? String.fromCodePoint(alphabet.upper + code - 97) : char;
  if (char >= '0' && char <= '9' && alphabet.digit) return String.fromCodePoint(alphabet.digit + code - 48);
  return char;
}
/** Accents are kept as combining marks after the styled letter, so Vietnamese stays readable. đ has no styled form. */
export const styleText = (text: string, name: AlphabetName) => Array.from(text.normalize('NFD'), (char) => mapLetter(char, alphabets[name])).join('');

const smallCaps: Record<string, string> = Object.fromEntries(Array.from('abcdefghijklmnopqrstuvwxyz', (char, index) => [char, Array.from('ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡxʏᴢ')[index]]));
const flipPairs = 'aɐbqcɔdpeǝfɟgƃhɥiᴉjɾkʞlןmɯnuoopdqbrɹsstʇunvʌwʍxxyʎzzA∀BᗺCƆDᗡEƎFℲG⅁HHIIJſKꓘLꞀMWNNOOPԀQΌRᴚSSTꓕU∩VΛWMXXY⅄ZZ1Ɩ2ᄅ3Ɛ4ㄣ5ϛ6977869.˙,\'\',?¿!¡(){}[]<>_‾&⅋"„';
const flip: Record<string, string> = {};
{ const chars = Array.from(flipPairs); for (let index = 0; index + 1 < chars.length; index += 2) flip[chars[index]] ??= chars[index + 1]; }
Object.assign(flip, { 8: '8', 0: '0', 9: '6', ')': '(', '}': '{', ']': '[', '>': '<', '7': 'ㄥ' });

export const toSmallCaps = (text: string) => Array.from(text.normalize('NFD').toLowerCase(), (char) => smallCaps[char] ?? char).join('');
export const upsideDown = (text: string) => text.split('\n').map((line) => Array.from(line.normalize('NFD').replace(/\p{M}/gu, ''), (char) => flip[char] ?? char).reverse().join('')).reverse().join('\n');
export const strike = (text: string, mark = '\u0336') => Array.from(new Intl.Segmenter().segment(text), ({ segment }) => /^\s$/.test(segment) && segment !== ' ' ? segment : segment + mark).join('');

const plain = new Map<string, string>();
for (const [name, alphabet] of Object.entries(alphabets)) {
  for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    const styled = mapLetter(char, alphabet);
    if (styled !== char && !plain.has(styled)) plain.set(styled, name.startsWith('squared') || name === 'circledDark' ? char.toUpperCase() : char);
  }
}
for (const [char, small] of Object.entries(smallCaps)) if (small !== char) plain.set(small, char);
export const toPlain = (text: string) => Array.from(text.replace(/[\u0335-\u0338\u0332\u0333]/g, ''), (char) => plain.get(char) ?? char).join('').normalize('NFC');

const text: Field = { id: 'text', kind: 'text', label: ['Your text', 'Văn bản của bạn'], example: ['Hello World 2026', 'Xin chao 2026'] };
const styles = {
  bold: ['Bold (serif)', 'Đậm (có chân)'], sansBold: ['Bold (sans)', 'Đậm (không chân)'], italic: ['Italic (serif)', 'Nghiêng (có chân)'], sansItalic: ['Italic (sans)', 'Nghiêng (không chân)'],
  boldItalic: ['Bold italic (serif)', 'Đậm nghiêng (có chân)'], sansBoldItalic: ['Bold italic (sans)', 'Đậm nghiêng (không chân)'], script: ['Cursive', 'Viết tay'], boldScript: ['Bold cursive', 'Viết tay đậm'],
  fraktur: ['Gothic', 'Gothic'], boldFraktur: ['Bold gothic', 'Gothic đậm'], doubleStruck: ['Double-struck', 'Nét đôi'], monospace: ['Monospace', 'Đơn cách'],
  circled: ['Circled', 'Trong vòng tròn'], circledDark: ['Circled (filled)', 'Vòng tròn đặc'], squared: ['Squared', 'Trong ô vuông'], squaredDark: ['Squared (filled)', 'Ô vuông đặc'], fullwidth: ['Wide', 'Chữ rộng'],
} as const satisfies Record<AlphabetName, readonly [string, string]>;
const note = ['Some apps and screen readers do not read these Unicode letters well; use them for short text only.', 'Một số ứng dụng và trình đọc màn hình không đọc tốt các ký tự này; chỉ nên dùng cho đoạn ngắn.'] as const;
const styled = (id: string, ...names: AlphabetName[]): Mode => ({ id, wide: true, fields: [text], run: (values) => ({ rows: names.map((name) => [styles[name], styleText(values.text, name)] as const), note }) });
const special = (value: string) => [
  [['Small caps', 'Chữ hoa nhỏ'], toSmallCaps(value)], [['Strikethrough', 'Gạch ngang'], strike(value)], [['Underline', 'Gạch chân'], strike(value, '\u0332')], [['Upside down', 'Lộn ngược'], upsideDown(value)],
] as const;

export const modes: readonly Mode[] = [
  { ...styled('fancy-text-generator'), run: (values) => ({ rows: [...(Object.keys(alphabets) as AlphabetName[]).map((name) => [styles[name], styleText(values.text, name)] as const), ...special(values.text)], note }) },
  styled('bold-text-generator', 'bold', 'sansBold', 'boldItalic', 'sansBoldItalic', 'boldScript', 'boldFraktur'),
  styled('italic-text-generator', 'italic', 'sansItalic', 'boldItalic', 'sansBoldItalic'),
  styled('cursive-text-generator', 'script', 'boldScript', 'fraktur', 'boldFraktur'),
  styled('bubble-text-generator', 'circled', 'circledDark', 'squared', 'squaredDark'),
  { id: 'small-caps-generator', wide: true, fields: [text], run: (values) => ({ rows: [special(values.text)[0]], note }) },
  { id: 'strikethrough-text-generator', wide: true, fields: [text], run: (values) => ({ rows: [special(values.text)[1], special(values.text)[2], [['Slashed', 'Gạch chéo'], strike(values.text, '\u0338')]], note }) },
  { id: 'upside-down-text-generator', wide: true, fields: [text], run: (values) => ({ rows: [special(values.text)[3]], note }) },
  { id: 'fancy-text-to-plain-text', fields: [{ ...text, id: 'styled', kind: 'area', label: ['Input', 'Đầu vào'], example: '𝓗𝓮𝓵𝓵𝓸 𝗪𝗼𝗿𝗹𝗱' }], run: (values) => ({ text: toPlain(values.styled) }) },
];
