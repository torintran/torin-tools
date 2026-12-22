import Papa from 'papaparse';
import { randomBytes, randomInt } from '../../shared/secure-random.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { toInsert, type Json } from '../json-validator/modes.ts';

// Made-up combinations of common names; example.com is reserved for documentation (RFC 2606).
const people = {
  en: { first: 'Alice Ben Carla Daniel Emma Felix Grace Henry Iris Jack Karen Liam Maya Noah Olivia Paul Quinn Ruby Samuel Tara Victor Wendy Zoe Aaron Bella'.split(' '),
    last: 'Adams Baker Carter Davis Evans Foster Green Harris Irwin Jones King Lewis Morgan Nelson Owens Parker Reed Scott Turner Walker Young Wright Hall Brooks Price'.split(' ') },
  vi: { first: 'An Bình Chi Dũng Giang Hà Hải Hạnh Hiếu Hoa Hùng Khánh Lan Linh Long Mai Minh Nam Ngọc Phúc Quân Sơn Thảo Trang Tuấn'.split(' '), last: 'Nguyễn Trần Lê Phạm Hoàng Huỳnh Phan Vũ Võ Đặng Bùi Đỗ Hồ Ngô Dương Lý'.split(' '),
    middle: 'Thị Văn Minh Ngọc Đức Thanh Quang Thu Hồng Gia'.split(' ') },
};
const places = { en: ['London', 'Toronto', 'Sydney', 'Dublin', 'Austin', 'Chicago', 'Berlin', 'Singapore'], vi: ['Hà Nội', 'Huế', 'Đà Nẵng', 'TP. Hồ Chí Minh', 'Cần Thơ', 'Hải Phòng', 'Đà Lạt', 'Nha Trang'] };
const companies = ['Northwind', 'Bluebird', 'Silverline', 'Greenfield', 'Brightpath', 'Stonebridge', 'Clearwater', 'Redwood'].flatMap((name) => ['Labs', 'Foods', 'Studio', 'Group'].map((kind) => name + ' ' + kind));
const words = 'river quiet window orange simple garden paper morning silver travel music bright winter coffee market story'.split(' ');
const one = <T,>(list: readonly T[]) => list[randomInt(list.length)];
type Person = { first: string; last: string; name: string };

export function person(language: string): Person {
  if (language === 'vi') {
    const [first, last] = [one(people.vi.first), one(people.vi.last)];
    return { first, last, name: `${last} ${one(people.vi.middle)} ${first}` };
  }
  const [first, last] = [one(people.en.first), one(people.en.last)];
  return { first, last, name: first + ' ' + last };
}
const ascii = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
function uuid() {
  const bytes = randomBytes(16);
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
}
const day = () => new Date(Date.UTC(2020, 0, 1) + randomInt(2500) * 86_400_000);
const makers: Record<string, (row: { index: number; who: Person; language: string }) => Json> = {
  id: ({ index }) => index + 1, uuid, name: ({ who }) => who.name, first_name: ({ who }) => who.first, last_name: ({ who }) => who.last,
  email: ({ who, index }) => `${ascii(who.first)}.${ascii(who.last)}${index + 1}@example.com`, username: ({ who }) => ascii(who.first) + randomInt(1000),
  phone: ({ language }) => language === 'vi' ? '09' + String(randomInt(10 ** 8)).padStart(8, '0') : `+1 555 01${String(randomInt(100)).padStart(2, '0')}`,
  city: ({ language }) => one(places[language === 'vi' ? 'vi' : 'en']), company: () => one(companies), age: () => 18 + randomInt(60), price: () => (100 + randomInt(99_900)) / 100, quantity: () => 1 + randomInt(20),
  active: () => randomInt(2) === 1, date: () => day().toISOString().slice(0, 10), datetime: () => new Date(day().getTime() + randomInt(86_400) * 1000).toISOString(),
  status: () => one(['new', 'pending', 'paid', 'cancelled']), ip: () => `192.0.2.${1 + randomInt(254)}`, url: () => `https://example.com/${one(words)}-${one(words)}`,
  color: () => '#' + randomInt(2 ** 24).toString(16).padStart(6, '0'), word: () => one(words), sentence: () => { const text = Array.from({ length: 5 + randomInt(6) }, () => one(words)).join(' '); return text[0].toUpperCase() + text.slice(1) + '.'; },
};
const known = Object.keys(makers);

export function makeRows(columns: string, count: number, language: string) {
  // `amount:price` names a column “amount” filled with prices.
  const wanted = columns.split(/[,\n]/).map((item) => item.trim()).filter(Boolean).map((item) => { const [name, type = name] = item.split(':').map((part) => part.trim()); return { name, type: type.toLowerCase() }; });
  const wrong = wanted.find(({ type }) => !Object.hasOwn(makers, type));
  if (wrong) throw new InputError(`Unknown type “${wrong.type.slice(0, 30)}”. Use: ${known.join(', ')}.`, `Không có kiểu “${wrong.type.slice(0, 30)}”. Dùng: ${known.join(', ')}.`);
  if (!wanted.length) throw new InputError('Add at least one column.', 'Hãy thêm ít nhất một cột.');
  return Array.from({ length: count }, (_, index) => { const row = { index, who: person(language), language }; return Object.fromEntries(wanted.map(({ name, type }) => [name, makers[type](row)])) as Record<string, Json>; });
}
const count: Field = { id: 'count', kind: 'number', label: ['Rows', 'Số dòng'], initial: '10', min: 1, max: 5000 };
const language: Field = { id: 'language', kind: 'select', label: ['Names', 'Tên người'], options: [['en', ['English', 'Tiếng Anh']], ['vi', ['Vietnamese', 'Tiếng Việt']]] };
const columns: Field = { id: 'columns', kind: 'text', label: ['Columns', 'Các cột'], initial: 'id, name, email, city, amount:price, active, date', hint: [`Types: ${known.join(', ')}. Rename with name:type.`, `Kiểu: ${known.join(', ')}. Đổi tên bằng tên:kiểu.`] };
const json = (rows: unknown) => ({ text: JSON.stringify(rows, null, 2), file: { name: 'mock-data.json', type: 'application/json' } });
const csv = (rows: Record<string, Json>[]) => ({ text: Papa.unparse(rows, { newline: '\n' }), file: { name: 'mock-data.csv', type: 'text/csv;charset=utf-8' } });
const whole = (value: string) => Math.floor(Number(value));

export const modes: readonly Mode[] = [
  { id: 'mock-data-generator', generate: true, fields: [columns, count, language, { id: 'format', kind: 'select', label: ['Format', 'Định dạng'], options: [['json', 'JSON'], ['csv', 'CSV'], ['sql', 'SQL INSERT']] }], run: (values) => {
    const rows = makeRows(values.columns, whole(values.count), values.language);
    return values.format === 'csv' ? csv(rows) : values.format === 'sql' ? { text: toInsert(rows, 'mock_data', 'postgresql', true), file: { name: 'mock-data.sql', type: 'application/sql' } } : json(rows);
  } },
  { id: 'mock-json-generator', generate: true, fields: [columns, count, language], run: (values) => json(makeRows(values.columns, whole(values.count), values.language)) },
  { id: 'mock-csv-generator', generate: true, fields: [columns, count, language], run: (values) => csv(makeRows(values.columns, whole(values.count), values.language)) },
  { id: 'random-name-generator', generate: true, fields: [{ ...count, label: ['How many', 'Số lượng'] }, language, { id: 'part', kind: 'select', label: ['Name', 'Phần tên'], options: [['name', ['Full name', 'Họ và tên']], ['first', ['First name', 'Tên']], ['last', ['Last name', 'Họ']]] }],
    run: (values) => ({ text: Array.from({ length: whole(values.count) }, () => person(values.language)[values.part as keyof Person]).join('\n') }) },
];
