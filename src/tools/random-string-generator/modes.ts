import { randomBytes, randomInt, shuffle } from '../../shared/secure-random.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

const count = (initial = '5', max = 1000): Field => ({ id: 'count', kind: 'number', label: ['How many', 'Số lượng'], initial, min: 1, max });
const length = (initial: string, max = 1024): Field => ({ id: 'length', kind: 'number', label: ['Length', 'Độ dài'], initial, min: 1, max });
const bytes = (initial = '32'): Field => ({ id: 'bytes', kind: 'number', label: ['Random bytes', 'Số byte ngẫu nhiên'], unit: 'byte', initial, min: 1, max: 1024 });
const whole = (value: string) => Math.floor(Number(value));
const many = (amount: string, make: () => string) => ({ text: Array.from({ length: whole(amount) }, make).join('\n') });
const hex = (size: number) => Array.from(randomBytes(size), (byte) => byte.toString(16).padStart(2, '0')).join('');
const base64 = (size: number, urlSafe: boolean) => {
  const text = btoa(String.fromCharCode(...randomBytes(size)));
  return urlSafe ? text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : text;
};
/** Uniform pick from an alphabet, without modulo bias. */
export const fromAlphabet = (alphabet: readonly string[], size: number) => Array.from({ length: size }, () => alphabet[randomInt(alphabet.length)]).join('');
const nanoAlphabet = Array.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz-');

/** A whole number from min to max, both included. Ranges over 2³² combine two draws. */
export function randomBetween(min: number, max: number) {
  const span = max - min + 1;
  if (span <= 2 ** 32) return min + randomInt(span);
  for (;;) {
    const value = randomInt(2 ** 21) * 2 ** 32 + randomInt(2 ** 32);
    const limit = Math.floor(2 ** 53 / span) * span;
    if (value < limit) return min + value % span;
  }
}

export const modes: readonly Mode[] = [
  { id: 'random-string-generator', generate: true, fields: [length('16'), count(), { id: 'custom', kind: 'text', optional: true, label: ['Extra characters', 'Ký tự thêm'], placeholder: '-_.' },
    { id: 'upper', kind: 'check', label: 'A–Z', initial: '1' }, { id: 'lower', kind: 'check', label: 'a–z', initial: '1' }, { id: 'digits', kind: 'check', label: '0–9', initial: '1' }],
  run: (values) => {
    const alphabet = [...new Set(Array.from((values.upper === '1' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '') + (values.lower === '1' ? 'abcdefghijklmnopqrstuvwxyz' : '') + (values.digits === '1' ? '0123456789' : '') + (values.custom ?? '')))];
    if (!alphabet.length) throw new InputError('Choose at least one set of characters.', 'Hãy chọn ít nhất một nhóm ký tự.');
    return many(values.count, () => fromAlphabet(alphabet, whole(values.length)));
  } },
  { id: 'nanoid-generator', generate: true, fields: [length('21', 255), count()], run: (values) => many(values.count, () => fromAlphabet(nanoAlphabet, whole(values.length))) },
  { id: 'random-hex-generator', generate: true, fields: [bytes('16'), count(), { id: 'uppercase', kind: 'check', label: ['Uppercase', 'Chữ hoa'] }], run: (values) => many(values.count, () => { const text = hex(whole(values.bytes)); return values.uppercase === '1' ? text.toUpperCase() : text; }) },
  { id: 'random-base64-generator', generate: true, fields: [bytes(), count(), { id: 'urlSafe', kind: 'check', label: ['URL-safe, no padding', 'Dạng URL-safe, không padding'] }], run: (values) => many(values.count, () => base64(whole(values.bytes), values.urlSafe === '1')) },
  { id: 'secret-key-generator', generate: true, fields: [{ id: 'bits', kind: 'select', label: ['Key size', 'Độ dài khóa'], options: [['256', '256 bit'], ['384', '384 bit'], ['512', '512 bit'], ['128', '128 bit']] },
    { id: 'format', kind: 'select', label: ['Format', 'Định dạng'], options: [['hex', 'Hex'], ['base64', 'Base64'], ['base64url', 'Base64URL']] }, count('1')],
  run: (values) => many(values.count, () => values.format === 'hex' ? hex(Number(values.bits) / 8) : base64(Number(values.bits) / 8, values.format === 'base64url')) },
  { id: 'pin-generator', generate: true, fields: [{ ...length('6', 32), min: 3 }, count('1')], run: (values) => many(values.count, () => fromAlphabet(Array.from('0123456789'), whole(values.length))) },
  { id: 'random-number-generator', generate: true, fields: [{ id: 'from', kind: 'number', label: ['From', 'Từ'], initial: '1', min: -1e15, max: 1e15 }, { id: 'to', kind: 'number', label: ['To', 'Đến'], initial: '100', min: -1e15, max: 1e15 }, count('1', 10_000),
    { id: 'unique', kind: 'check', label: ['No repeats', 'Không lặp lại'] }, { id: 'sort', kind: 'check', label: ['Sort', 'Sắp xếp'] }],
  run: (values) => {
    const min = Math.ceil(Number(values.from)), max = Math.floor(Number(values.to)), amount = whole(values.count);
    if (min > max) throw new InputError('“From” must not be larger than “To”.', '“Từ” không được lớn hơn “Đến”.');
    const size = max - min + 1;
    if (values.unique === '1' && amount > size) throw new InputError(`There are only ${size} different numbers in this range.`, `Khoảng này chỉ có ${size} số khác nhau.`);
    let numbers: number[];
    if (values.unique === '1' && size <= amount * 4) numbers = shuffle(Array.from({ length: size }, (_, index) => min + index)).slice(0, amount);
    else if (values.unique === '1') { const set = new Set<number>(); while (set.size < amount) set.add(randomBetween(min, max)); numbers = [...set]; } else numbers = Array.from({ length: amount }, () => randomBetween(min, max));
    if (values.sort === '1') numbers.sort((a, b) => a - b);
    return { text: numbers.join('\n') };
  } },
  { id: 'random-picker', generate: true, fields: [{ id: 'items', kind: 'area', label: ['List, one per line', 'Danh sách, mỗi dòng một mục'], placeholder: ['Names or options…', 'Tên hoặc lựa chọn…'], example: ['Ana\nBo\nChi\nDan', 'An\nBình\nChi\nDũng'] }, { id: 'winners', kind: 'number', label: ['Pick', 'Chọn'], initial: '1', min: 1, max: 10_000 }],
    run: (values) => {
      const items = values.items.split(/\r?\n/).map((line) => line.trim()).filter(Boolean), amount = whole(values.winners);
      if (amount > items.length) throw new InputError(`The list has only ${items.length} entries.`, `Danh sách chỉ có ${items.length} mục.`);
      return { text: shuffle(items).slice(0, amount).join('\n') };
    } },
  { id: 'dice-roller', generate: true, fields: [{ id: 'sides', kind: 'select', label: ['Dice', 'Xúc xắc'], options: ['6', '4', '8', '10', '12', '20', '100'].map((sides) => [sides, 'd' + sides] as const) }, { id: 'dice', kind: 'number', label: ['How many', 'Số lượng'], initial: '2', min: 1, max: 100 }, { id: 'modifier', kind: 'number', label: ['Add to total', 'Cộng vào tổng'], initial: '0', min: -1000, max: 1000 }],
    run: (values, { t }) => { const rolls = Array.from({ length: whole(values.dice) }, () => 1 + randomInt(Number(values.sides))); return { text: rolls.join(' ') + '\n' + t(['Total: ', 'Tổng: ']) + (rolls.reduce((sum, roll) => sum + roll, 0) + Number(values.modifier)) }; } },
  { id: 'coin-flip', generate: true, fields: [{ id: 'coins', kind: 'number', label: ['Flips', 'Số lần tung'], initial: '1', min: 1, max: 1000 }], run: (values, { t }) => {
    const flips = Array.from({ length: whole(values.coins) }, () => randomInt(2)), heads = flips.filter(Boolean).length;
    return { text: flips.map((flip) => t(flip ? ['Heads', 'Ngửa'] : ['Tails', 'Sấp'])).join(', '), note: flips.length > 1 ? [`${heads} heads, ${flips.length - heads} tails.`, `${heads} ngửa, ${flips.length - heads} sấp.`] : undefined };
  } },
  { id: 'random-color-generator', generate: true, fields: [count(), { id: 'colorFormat', kind: 'select', label: ['Format', 'Định dạng'], options: [['hex', 'HEX'], ['rgb', 'RGB']] }], run: (values) => many(values.count, () => {
    const color = [...randomBytes(3)];
    return values.colorFormat === 'rgb' ? `rgb(${color.join(', ')})` : '#' + color.map((channel) => channel.toString(16).padStart(2, '0')).join('').toUpperCase();
  }) },
];
