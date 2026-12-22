import type { Field, L, Mode } from '../../shared/quick-tool/types.ts';
import { headers, mimeTypes, statuses } from './data.ts';

const filter = (example: string): Field => ({ id: 'query', kind: 'text', optional: true, label: ['Filter', 'Lọc'], placeholder: ['e.g. ' + example, 'ví dụ ' + example] });
const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase();
/** Rows whose text holds every word of the filter, ignoring case and Vietnamese accents. */
export function filterRows(rows: readonly (readonly string[])[], query = '') {
  const terms = fold(query).split(/\s+/).filter(Boolean);
  return rows.filter((row) => { const text = fold(row.join(' ')); return terms.every((term) => text.includes(term)); });
}
const lookup = (id: string, example: string, head: readonly L[], rows: readonly (readonly L[])[]): Mode => ({ id, wide: true, fields: [filter(example)],
  run: (values, { t }) => ({ table: { head, rows: filterRows(rows.map((row) => row.map(t)), values.query) } }) });

const controls = 'NUL SOH STX ETX EOT ENQ ACK BEL BS TAB LF VT FF CR SO SI DLE DC1 DC2 DC3 DC4 NAK SYN ETB CAN EM SUB ESC FS GS RS US'.split(' ');
export const asciiRows = Array.from({ length: 128 }, (_, code) => [String(code), code.toString(16).toUpperCase().padStart(2, '0'), code.toString(8).padStart(3, '0'), code.toString(2).padStart(7, '0'),
  code < 32 ? controls[code] : code === 32 ? 'SPACE' : code === 127 ? 'DEL' : String.fromCharCode(code)]);

export const modes: readonly Mode[] = [
  lookup('http-status-codes', '404', [['Code', 'Mã'], ['Name', 'Tên'], ['Meaning', 'Ý nghĩa']], statuses),
  lookup('http-headers', 'cache', [['Header', 'Header'], ['Used in', 'Dùng trong'], ['What it does', 'Tác dụng']], headers),
  lookup('mime-types', 'webp', [['Extension', 'Phần mở rộng'], ['MIME type', 'Kiểu MIME'], ['Format', 'Định dạng']], mimeTypes),
  lookup('ascii-table', '65', [['Decimal', 'Thập phân'], 'Hex', ['Octal', 'Bát phân'], ['Binary', 'Nhị phân'], ['Character', 'Ký tự']], asciiRows),
];
