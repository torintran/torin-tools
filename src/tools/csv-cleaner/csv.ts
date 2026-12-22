import Papa from 'papaparse';
import { InputError } from '../../shared/quick-tool/types.ts';

export const separators = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' } as const;
export type Table = { head: string[]; rows: string[][]; delimiter: string };

/** Raw rows as written, so checks can see lines with too many or too few cells. */
export function readRows(text: string, delimiter = '') {
  const result = Papa.parse<string[]>(text.replace(/^\ufeff/, ''), { delimiter, skipEmptyLines: false, delimitersToGuess: [',', ';', '\t', '|'] });
  const rows = result.data;
  if (rows.length > 1 && rows.at(-1)!.length === 1 && rows.at(-1)![0] === '') rows.pop();
  return { rows, delimiter: result.meta.delimiter, errors: result.errors.filter(({ type }) => type === 'Quotes') };
}

/** A header row and data rows padded or cut to its width. */
export function readTable(text: string, delimiter = ''): Table {
  const parsed = readRows(text, delimiter);
  if (parsed.errors.length) throw new InputError(`A quote is not closed or misplaced near row ${(parsed.errors[0].row ?? 0) + 1}.`, `Dấu nháy bị thiếu hoặc đặt sai gần dòng ${(parsed.errors[0].row ?? 0) + 1}.`);
  const [head = [], ...rows] = parsed.rows.filter((row) => row.some((cell) => cell !== ''));
  if (!head.length) throw new InputError('There is no header row.', 'Không có dòng tiêu đề.');
  const width = rows.reduce((most, row) => Math.max(most, row.length), head.length);
  const names = Array.from({ length: width }, (_, index) => head[index] ?? `column_${index + 1}`);
  return { head: names, rows: rows.map((row) => names.map((_, index) => row[index] ?? '')), delimiter: parsed.delimiter };
}

export const writeTable = ({ head, rows }: Pick<Table, 'head' | 'rows'>, delimiter: string) => Papa.unparse([head, ...rows], { delimiter, newline: '\n' });

/** Column by header name (ignoring case) or by number, counted from 1. */
export function findColumn(head: readonly string[], wanted: string) {
  const name = wanted.trim();
  let at = head.indexOf(name);
  if (at < 0) at = head.findIndex((item) => item.trim().toLowerCase() === name.toLowerCase());
  if (at < 0 && /^\d+$/.test(name) && Number(name) >= 1 && Number(name) <= head.length) at = Number(name) - 1;
  if (at < 0) throw new InputError(`There is no column “${name.slice(0, 40)}”. Columns: ${head.join(', ').slice(0, 200)}`, `Không có cột “${name.slice(0, 40)}”. Các cột: ${head.join(', ').slice(0, 200)}`);
  return at;
}

export const isNumber = (value: string) => value.trim() !== '' && Number.isFinite(Number(value));

export function columnType(values: readonly string[]) {
  const filled = values.filter((value) => value.trim());
  if (!filled.length) return 'empty';
  if (filled.every(isNumber)) return 'number';
  if (filled.every((value) => /^(true|false)$/i.test(value.trim()))) return 'boolean';
  if (filled.every((value) => /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}.*)?$/.test(value.trim()))) return 'date';
  return 'text';
}

const escapeXml = (value: string) => value.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!);
const clip = (value: string, length: number) => value.length > length ? value.slice(0, length - 1) + '…' : value;

/** A bar or line chart of one series, as a standalone SVG. */
export function chartSvg(points: readonly { label: string; value: number }[], { kind, title, format }: { kind: string; title: string; format: (value: number) => string }) {
  const width = 860, height = 440, left = 76, right = 20, top = 48, bottom = 70;
  const low = Math.min(0, ...points.map(({ value }) => value)), high = Math.max(0, ...points.map(({ value }) => value));
  const rough = (high - low || 1) / 5, power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((value) => value >= rough)!;
  const min = Math.floor(low / step) * step, max = Math.ceil(high / step) * step || step;
  const y = (value: number) => top + (max - value) / (max - min) * (height - top - bottom);
  const slot = (width - left - right) / points.length, x = (index: number) => left + slot * (index + .5);
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial, sans-serif" font-size="13" fill="#14242b">`,
    `<rect width="100%" height="100%" fill="#fff"/><text x="${left}" y="26" font-size="17" font-weight="700">${escapeXml(clip(title, 80))}</text>`];
  for (let tick = 0; tick <= Math.round((max - min) / step); tick++) {
    const value = min + tick * step;
    parts.push(`<line x1="${left}" x2="${width - right}" y1="${y(value)}" y2="${y(value)}" stroke="${Math.abs(value) < step / 1e6 ? '#50645d' : '#d9ded3'}"/><text x="${left - 8}" y="${y(value) + 4}" text-anchor="end">${escapeXml(format(value))}</text>`);
  }
  if (kind === 'line') {
    parts.push(`<polyline fill="none" stroke="#103d35" stroke-width="2.5" stroke-linejoin="round" points="${points.map(({ value }, index) => `${x(index)},${y(value)}`).join(' ')}"/>`);
    if (points.length <= 60) points.forEach(({ value }, index) => parts.push(`<circle cx="${x(index)}" cy="${y(value)}" r="3.5" fill="#103d35"/>`));
  } else points.forEach(({ value }, index) => parts.push(`<rect x="${x(index) - slot * .36}" y="${Math.min(y(value), y(0))}" width="${slot * .72}" height="${Math.abs(y(value) - y(0))}" rx="2" fill="#103d35"/>`));
  const every = Math.ceil(points.length / 14);
  points.forEach(({ label }, index) => { if (index % every === 0) parts.push(`<text x="${x(index)}" y="${height - bottom + 18}" text-anchor="end" transform="rotate(-28 ${x(index)} ${height - bottom + 18})">${escapeXml(clip(label, 14))}</text>`); });
  return parts.join('') + '</svg>';
}
