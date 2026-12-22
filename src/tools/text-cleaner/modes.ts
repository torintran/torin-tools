import { decodeHTML } from 'entities';
import { shuffle } from '../../shared/secure-random.ts';
import type { Field, Mode, Values } from '../../shared/quick-tool/types.ts';

const text: Field = { id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste text or a list…', 'Dán văn bản hoặc danh sách…'],
  example: ['banana\n  apple\nCherry\n\nbanana\nitem 10\nitem 2', 'chuối\n  táo\nCam\n\nchuối\nmục 10\nmục 2'] };
const check = (id: string, en: string, vi: string, initial = '0'): Field => ({ id, kind: 'check', label: [en, vi], initial });

export const lines = (value: string) => value.split(/\r\n|\r|\n/);

export const trimLines = (value: string) => lines(value).map((line) => line.trim()).join('\n');
/** Runs of spaces and tabs become one space; line breaks stay. */
export const collapseSpaces = (value: string) => value.replace(/[^\S\r\n]+/g, ' ');
export const dropEmpty = (value: string) => lines(value).filter((line) => line.trim()).join('\n');

export function dedupe(value: string, ignoreCase: boolean, ignoreSpace: boolean) {
  const seen = new Set<string>();
  return lines(value).filter((line) => {
    let key = ignoreSpace ? line.trim() : line;
    if (ignoreCase) key = key.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).join('\n');
}

export function sortLines(value: string, order: string, descending: boolean, ignoreCase: boolean, locale: string) {
  const collator = new Intl.Collator(locale, { numeric: order === 'natural', sensitivity: ignoreCase ? 'accent' : 'variant' });
  const sorted = lines(value).sort((a, b) => (order === 'length' ? Array.from(a).length - Array.from(b).length : 0) || collator.compare(a, b));
  return (descending ? sorted.reverse() : sorted).join('\n');
}

export const straightQuotes = (value: string) => value
  .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'").replace(/[\u201C-\u201F\u2033\u00AB\u00BB]/g, '"');

export const removeLineNumbers = (value: string) => lines(value).map((line) => line.replace(/^\s*\d+\s*(?:[.):|\-]\s?|\t|\s)/, '')).join('\n');

/** Plain text of HTML source. A text transform only: its result is never inserted into a page. */
export function stripHtml(value: string) {
  const plain = value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6]|tr|section|article|blockquote|pre)\s*>/gi, '\n')
    .replace(/<\/?[a-z!](?:"[^"]*"|'[^']*'|[^'">])*>/gi, '');
  return decodeHTML(plain).replace(/[^\S\n]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function clean(values: Values) {
  let result = values.text;
  if (values.trim === '1') result = trimLines(result);
  if (values.spaces === '1') result = collapseSpaces(result);
  if (values.quotes === '1') result = straightQuotes(result);
  if (values.empty === '1') result = dropEmpty(result);
  if (values.dedupe === '1') result = dedupe(result, false, false);
  return result;
}

export const modes: readonly Mode[] = [
  { id: 'text-cleaner', fields: [text, check('trim', 'Trim each line', 'Cắt khoảng trắng đầu và cuối dòng', '1'), check('spaces', 'Collapse extra spaces', 'Gộp khoảng trắng thừa', '1'),
    check('empty', 'Remove empty lines', 'Xóa dòng trống', '1'), check('dedupe', 'Remove duplicate lines', 'Xóa dòng trùng'), check('quotes', 'Straighten curly quotes', 'Đổi nháy cong thành nháy thẳng')],
  run: (values) => ({ text: clean(values) }) },
  { id: 'sort-lines', fields: [text, { id: 'order', kind: 'select', label: ['Sort by', 'Sắp xếp theo'], options: [
    ['alpha', ['Alphabet', 'Bảng chữ cái']], ['natural', ['Natural (2 before 10)', 'Tự nhiên (2 trước 10)']], ['length', ['Line length', 'Độ dài dòng']]] },
  { id: 'direction', kind: 'select', label: ['Direction', 'Thứ tự'], options: [['asc', ['Ascending', 'Tăng dần']], ['desc', ['Descending', 'Giảm dần']]] },
  check('ignoreCase', 'Ignore case', 'Không phân biệt hoa thường', '1')],
  run: (values, { locale }) => ({ text: sortLines(values.text, values.order, values.direction === 'desc', values.ignoreCase === '1', locale) }) },
  { id: 'remove-duplicate-lines', fields: [text, check('ignoreCase', 'Ignore case', 'Không phân biệt hoa thường'), check('ignoreSpace', 'Ignore spaces around lines', 'Bỏ qua khoảng trắng đầu và cuối dòng')],
    run: (values) => {
      const result = dedupe(values.text, values.ignoreCase === '1', values.ignoreSpace === '1');
      const removed = lines(values.text).length - lines(result).length;
      return { text: result, note: [`${removed} duplicate lines removed.`, `Đã xóa ${removed} dòng trùng.`] };
    } },
  { id: 'remove-empty-lines', fields: [text], run: (values) => ({ text: dropEmpty(values.text) }) },
  { id: 'remove-extra-spaces', fields: [text], run: (values) => ({ text: trimLines(collapseSpaces(values.text)) }) },
  { id: 'trim-whitespace', fields: [text], run: (values) => ({ text: trimLines(values.text) }) },
  { id: 'reverse-lines', fields: [text, { id: 'unit', kind: 'select', label: ['Reverse', 'Đảo ngược'], options: [
    ['lines', ['Order of lines', 'Thứ tự dòng']], ['chars', ['Characters in each line', 'Ký tự trong từng dòng']]] }],
  run: (values, { locale }) => {
    if (values.unit !== 'chars') return { text: lines(values.text).reverse().join('\n') };
    const graphemes = new Intl.Segmenter(locale);
    return { text: lines(values.text).map((line) => [...graphemes.segment(line)].map(({ segment }) => segment).reverse().join('')).join('\n') };
  } },
  { id: 'shuffle-lines', generate: true, fields: [text], run: (values) => { const items = lines(values.text); shuffle(items); return { text: items.join('\n') }; } },
  { id: 'line-numbers', fields: [text, { id: 'action', kind: 'select', label: ['Action', 'Thao tác'], options: [['add', ['Add numbers', 'Thêm số']], ['remove', ['Remove numbers', 'Xóa số']]] },
    { id: 'start', kind: 'number', label: ['Start at', 'Bắt đầu từ'], initial: '1', min: 0, max: 1e9 },
    { id: 'separator', kind: 'select', label: ['After the number', 'Sau số'], options: [['. ', ['Dot (1. )', 'Dấu chấm (1. )']], [') ', ['Bracket (1) )', 'Ngoặc (1) )']], ['\t', ['Tab', 'Tab']], [': ', ['Colon (1: )', 'Hai chấm (1: )']]] }],
  run: (values) => ({ text: values.action === 'remove' ? removeLineNumbers(values.text)
    : lines(values.text).map((line, index) => Math.floor(Number(values.start)) + index + values.separator + line).join('\n') }) },
  { id: 'smart-quotes-to-straight', fields: [{ ...text, example: ['“It’s ready,” she said.', '“Xong rồi,” cô ấy nói.'] }], run: (values) => ({ text: straightQuotes(values.text) }) },
  { id: 'strip-html-tags', fields: [{ ...text, placeholder: ['Paste HTML…', 'Dán HTML…'], example: '<h1>Hello</h1>\n<p>Fish &amp; <b>chips</b></p>' }], run: (values) => ({ text: stripHtml(values.text) }) },
];
