import { InputError, type Mode } from '../../shared/quick-tool/types.ts';

export function inClause(value: string, { column, quote, unique, negate }: { column: string; quote: string; unique: boolean; negate: boolean }) {
  let items = value.split(/[\r\n,;\t]+/).map((item) => item.trim().replace(/^(['"])(.*)\1$/, '$2')).filter(Boolean);
  if (unique) items = [...new Set(items)];
  const numeric = quote === 'never' || (quote === 'auto' && items.every((item) => /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(item)));
  if (quote === 'never' && items.some((item) => !/^-?\d+(?:\.\d+)?$/.test(item))) throw new InputError('Some values are not numbers, so they need quotes.', 'Có giá trị không phải số nên cần dấu nháy.');
  const operator = negate ? 'NOT IN' : 'IN';
  return { count: items.length, text: `${column.trim() || 'id'} ${operator} (${items.map((item) => numeric ? item : "'" + item.replaceAll("'", "''") + "'").join(', ')})` };
}

/**
 * One line of SQL: comments go, whitespace collapses, and quoted text stays as it is. Hints (`/*+`) and
 * MySQL version comments (`/*!`) are code, so they stay. A backslash inside '…' is read as an escape.
 */
export function minifySql(sql: string) {
  const tokens = /('(?:[^'\\]|''|\\[\s\S])*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]\n]*\]|\$([A-Za-z_]\w*)?\$[\s\S]*?\$\2\$|\/\*[+!][\s\S]*?\*\/)|--[^\n]*|\/\*[\s\S]*?\*\/|\s+/g;
  let output = '', gap = false, last = 0;
  const add = (part: string) => {
    if (!part) return;
    if (gap && output && !/[(,;]$/.test(output) && !/^[),;]/.test(part)) output += ' ';
    output += part;
    gap = false;
  };
  for (const match of sql.matchAll(tokens)) {
    add(sql.slice(last, match.index));
    last = match.index + match[0].length;
    if (match[1]) add(match[0]); else gap = true;
  }
  add(sql.slice(last));
  return output;
}

export const modes: readonly Mode[] = [
  { id: 'sql-in-clause-generator', fields: [{ id: 'values', kind: 'area', label: ['Values', 'Giá trị'], placeholder: ['One per line, or separated by commas', 'Mỗi dòng một giá trị, hoặc cách nhau bằng dấu phẩy'], example: "ana@example.com\nbo@example.com\nana@example.com" }, { id: 'column', kind: 'text', label: ['Column', 'Cột'], initial: 'id' },
    { id: 'quote', kind: 'select', label: ['Quotes', 'Dấu nháy'], options: [['auto', ['Automatic', 'Tự động']], ['always', ['Always', 'Luôn thêm']], ['never', ['Never (numbers)', 'Không (số)']]] }, { id: 'unique', kind: 'check', label: ['Remove duplicates', 'Bỏ giá trị trùng'], initial: '1' }, { id: 'negate', kind: 'check', label: 'NOT IN' }],
  run: (values) => { const result = inClause(values.values, { column: values.column, quote: values.quote, unique: values.unique === '1', negate: values.negate === '1' }); return { text: result.text, note: [`${result.count} values.`, `${result.count} giá trị.`] }; } },
  { id: 'sql-minifier', fields: [{ id: 'sql', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste SQL…', 'Dán SQL…'], example: "SELECT id,\n       name -- shown in the list\nFROM users\nWHERE note = 'two  spaces'\n  AND active = 1;" }], run: (values) => ({ text: minifySql(values.sql) }) },
];
