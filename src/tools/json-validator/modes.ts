import Papa from 'papaparse';
import { queryJson } from './jsonpath.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Line, column and reason of the first syntax error, without depending on the browser's error wording. */
export function findJsonError(text: string): { line: number; column: number; en: string; vi: string } | undefined {
  let at = 0;
  const fail = (en: string, vi: string): never => { throw { at, en, vi }; };
  const space = () => { while (/[ \t\r\n]/.test(text[at] ?? '')) at++; };
  function string() {
    at++;
    for (;;) {
      const char = text[at];
      if (char === undefined) fail('this string is never closed', 'chuỗi chưa được đóng');
      if (char === '"') { at++; return; }
      if (char < ' ') fail('a string cannot contain a raw line break or control character', 'chuỗi không được chứa xuống dòng hoặc ký tự điều khiển');
      if (char === '\\') {
        if (!/^\\(?:["\\/bfnrt]|u[0-9a-f]{4})/i.test(text.slice(at, at + 6))) fail('unknown escape sequence', 'ký tự escape không hợp lệ');
        at += text[at + 1] === 'u' ? 6 : 2;
      } else at++;
    }
  }
  function value(depth: number): void {
    if (depth > 2000) fail('nested too deeply', 'lồng quá sâu');
    space();
    const char = text[at];
    if (char === undefined) fail('a value is missing', 'thiếu giá trị');
    if (char === '"') return string();
    if (char === '{' || char === '[') {
      const close = char === '{' ? '}' : ']';
      at++; space();
      if (text[at] === close) { at++; return; }
      for (;;) {
        space();
        if (char === '{') {
          if (text[at] === '}') fail('trailing comma', 'dư dấu phẩy ở cuối');
          if (text[at] !== '"') fail('keys must be in double quotes', 'tên khóa phải nằm trong dấu nháy kép');
          string(); space();
          if (text[at] !== ':') fail('expected “:” after the key', 'thiếu “:” sau tên khóa');
          at++;
        } else if (text[at] === ']') fail('trailing comma', 'dư dấu phẩy ở cuối');
        value(depth + 1); space();
        if (text[at] === ',') { at++; continue; }
        if (text[at] === close) { at++; return; }
        fail(`expected “,” or “${close}”`, `thiếu “,” hoặc “${close}”`);
      }
    }
    const token = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w.])/.exec(text.slice(at, at + 400));
    if (!token) fail(char === "'" ? 'use double quotes, not single quotes' : 'unexpected value', char === "'" ? 'dùng dấu nháy kép, không dùng nháy đơn' : 'giá trị không hợp lệ');
    at += token![0].length;
  }
  try {
    value(0); space();
    if (at < text.length) fail('unexpected text after the end of the JSON', 'có nội dung thừa sau khi JSON kết thúc');
    return undefined;
  } catch (error) {
    const { at: position, en, vi } = error as { at: number; en: string; vi: string };
    const before = text.slice(0, position).split('\n');
    return { line: before.length, column: before.at(-1)!.length + 1, en, vi };
  }
}

export function parseJson(text: string): Json {
  try { return JSON.parse(text) as Json; } catch {
    const problem = findJsonError(text);
    throw problem ? new InputError(`Line ${problem.line}, column ${problem.column}: ${problem.en}.`, `Dòng ${problem.line}, cột ${problem.column}: ${problem.vi}.`) : new InputError('This is not valid JSON.', 'JSON không hợp lệ.');
  }
}

const isObject = (value: Json): value is { [key: string]: Json } => typeof value === 'object' && value !== null && !Array.isArray(value);
/** Assigns without triggering the `__proto__` setter. */
const put = (target: object, key: string, value: unknown) => Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true });

export function sortKeys(value: Json, descending = false): Json {
  if (Array.isArray(value)) return value.map((item) => sortKeys(item, descending));
  if (!isObject(value)) return value;
  const result = {};
  for (const key of Object.keys(value).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0) * (descending ? -1 : 1))) put(result, key, sortKeys(value[key], descending));
  return result;
}

/** Nested keys as `a.b[0].c`. Dots and brackets inside a key are written `["a.b"]` so unflatten can restore them. */
export function flatten(value: Json, path = '', result: Record<string, Json> = {}) {
  const entries = Array.isArray(value) ? value.map((item, index) => ['[' + index + ']', item] as const)
    : isObject(value) ? Object.entries(value).map(([key, item]) => [key === '' || /[.[\]"]/.test(key) ? '[' + JSON.stringify(key) + ']' : (path ? '.' : '') + key, item] as const) : [];
  if (!entries.length) { put(result, path, value); return result; }
  for (const [key, item] of entries) flatten(item, path + key, result);
  return result;
}

export function unflatten(value: Json): Json {
  if (!isObject(value)) throw new InputError('Enter a JSON object of path → value.', 'Hãy nhập một object JSON dạng đường dẫn → giá trị.');
  const entries = Object.entries(value);
  if (entries.length === 1 && entries[0][0] === '') return entries[0][1];
  const root: { value?: Json } = {};
  for (const [path, item] of entries) {
    const steps: (string | number)[] = [];
    let rest = path;
    while (rest) {
      const match = /^\[(\d+)\]\.?/.exec(rest) ?? /^\[("(?:[^"\\]|\\.)*")\]\.?/.exec(rest) ?? /^([^.[\]]+)\.?/.exec(rest);
      if (!match) throw new InputError(`Cannot read the path “${path}”.`, `Không đọc được đường dẫn “${path}”.`);
      steps.push(rest[0] !== '[' ? match[1] : match[1][0] === '"' ? JSON.parse(match[1]) as string : Number(match[1]));
      rest = rest.slice(match[0].length);
    }
    let holder: object = root;
    let key: string | number = 'value';
    for (const step of steps) {
      if (typeof step === 'number' && step > 100_000) throw new InputError('An array index is too large.', 'Chỉ số mảng quá lớn.');
      if (!Object.hasOwn(holder, key)) put(holder, String(key), typeof step === 'number' ? [] : {});
      const next = (holder as Record<string, unknown>)[key];
      if (typeof next !== 'object' || next === null || Array.isArray(next) !== (typeof step === 'number')) throw new InputError(`“${path}” conflicts with another path.`, `“${path}” xung đột với đường dẫn khác.`);
      holder = next; key = step;
    }
    put(holder, String(key), item);
  }
  const fill = (node: unknown): void => {
    if (Array.isArray(node)) for (let index = 0; index < node.length; index++) if (!(index in node)) node[index] = null;
    if (typeof node === 'object' && node) Object.values(node).forEach(fill);
  };
  fill(root.value);
  return root.value!;
}

export type Difference = { path: string; kind: 'added' | 'removed' | 'changed'; before?: Json; after?: Json };
/** Differences by path. Object key order does not matter; array items are compared by position. */
export function diffJson(before: Json, after: Json, path = '$', result: Difference[] = []): Difference[] {
  const lists = Array.isArray(before) && Array.isArray(after);
  if (lists || (isObject(before) && isObject(after))) {
    const a = before as Record<string, Json>, b = after as Record<string, Json>;
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const next = path + (lists ? `[${key}]` : /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? '.' + key : `[${JSON.stringify(key)}]`);
      if (!Object.hasOwn(a, key)) result.push({ path: next, kind: 'added', after: b[key] });
      else if (!Object.hasOwn(b, key)) result.push({ path: next, kind: 'removed', before: a[key] });
      else diffJson(a[key], b[key], next, result);
    }
  } else if (JSON.stringify(before) !== JSON.stringify(after)) result.push({ path, kind: 'changed', before, after });
  return result;
}

const typeName = (key: string) => (key.replace(/[^\p{L}\p{N}]+(.)?/gu, (_match, char?: string) => char?.toUpperCase() ?? '').replace(/^\p{L}/u, (char) => char.toUpperCase()).replace(/^(?=\d)/, '_')) || 'Item';
const property = (key: string) => /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);

export function toTypeScript(value: Json, rootName = 'Root') {
  const blocks: string[] = [];
  const used = new Set<string>();
  function unique(name: string) { let next = name, count = 2; while (used.has(next)) next = name + count++; used.add(next); return next; }
  /** One interface for all samples at the same place: a key missing from some samples is optional. */
  function describe(samples: Json[], name: string): string {
    const types = new Set<string>();
    const objects = samples.filter(isObject);
    const arrays = samples.filter(Array.isArray) as Json[][];
    for (const sample of samples) if (sample === null) types.add('null'); else if (typeof sample !== 'object') types.add(typeof sample);
    if (arrays.length) {
      const items = arrays.flat();
      const inner = items.length ? describe(items, name.endsWith('s') && name.length > 2 ? name.slice(0, -1) : name + 'Item') : 'unknown';
      types.add(inner.includes(' | ') ? `(${inner})[]` : inner + '[]');
    }
    if (objects.length) {
      const own = unique(name);
      const position = blocks.push('') - 1;
      const keys = [...new Set(objects.flatMap(Object.keys))];
      blocks[position] = `export interface ${own} {\n` + keys.map((key) => {
        const present = objects.filter((item) => Object.hasOwn(item, key));
        return `  ${property(key)}${present.length < objects.length ? '?' : ''}: ${describe(present.map((item) => item[key]), typeName(key))};`;
      }).join('\n') + (keys.length ? '\n' : '') + '}';
      types.add(own);
    }
    return [...types].sort((a, b) => Number(a === 'null') - Number(b === 'null')).join(' | ');
  }
  const name = typeName(rootName);
  const type = describe([value], name);
  if (type !== name) blocks.unshift(`export type ${unique(name)} = ${type};`);
  return blocks.join('\n\n');
}

export function toSchema(value: Json) {
  type Schema = { [key: string]: unknown };
  function describe(samples: Json[]): Schema {
    const types = new Set<string>();
    const schema: Schema = {};
    for (const sample of samples) types.add(sample === null ? 'null' : Array.isArray(sample) ? 'array' : typeof sample === 'number' ? Number.isInteger(sample) ? 'integer' : 'number' : typeof sample);
    if (types.has('number')) types.delete('integer');
    schema.type = types.size === 1 ? [...types][0] : [...types];
    const objects = samples.filter(isObject);
    if (objects.length) {
      const properties = {};
      const keys = [...new Set(objects.flatMap(Object.keys))];
      for (const key of keys) put(properties, key, describe(objects.filter((item) => Object.hasOwn(item, key)).map((item) => item[key])));
      schema.properties = properties;
      const required = keys.filter((key) => objects.every((item) => Object.hasOwn(item, key)));
      if (required.length) schema.required = required;
    }
    const items = (samples.filter(Array.isArray) as Json[][]).flat();
    if (items.length) schema.items = describe(items);
    return schema;
  }
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', ...describe([value]) };
}

export type Dialect = 'postgresql' | 'mysql' | 'sqlite' | 'sqlserver';
export function toInsert(rows: readonly { readonly [key: string]: Json }[], table: string, dialect: Dialect, withCreate: boolean) {
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  if (!rows.length || !columns.length) throw new InputError('There are no rows to insert.', 'Không có dòng nào để chèn.');
  const quote = (name: string) => dialect === 'mysql' ? '`' + name.replaceAll('`', '``') + '`' : dialect === 'sqlserver' ? '[' + name.replaceAll(']', ']]') + ']' : '"' + name.replaceAll('"', '""') + '"';
  const target = table.split('.').map((part) => quote(part.trim())).join('.');
  const literal = (value: Json | undefined): string => {
    if (value === null || value === undefined) return 'NULL';
    if (typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return dialect === 'sqlite' || dialect === 'sqlserver' ? value ? '1' : '0' : value ? 'TRUE' : 'FALSE';
    let text = typeof value === 'string' ? value : JSON.stringify(value);
    // MySQL reads backslash as an escape inside strings unless NO_BACKSLASH_ESCAPES is set.
    if (dialect === 'mysql') text = text.replaceAll('\\', '\\\\');
    return (dialect === 'sqlserver' ? 'N' : '') + "'" + text.replaceAll("'", "''") + "'";
  };
  const type = (column: string) => {
    const values = rows.map((row) => row[column]).filter((value) => value !== null && value !== undefined);
    const all = (test: (value: Json) => boolean) => values.length > 0 && values.every(test);
    if (all((value) => typeof value === 'boolean')) return dialect === 'sqlserver' ? 'BIT' : dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';
    if (all((value) => Number.isInteger(value))) return dialect === 'sqlite' ? 'INTEGER' : 'BIGINT';
    if (all((value) => typeof value === 'number')) return { postgresql: 'DOUBLE PRECISION', mysql: 'DOUBLE', sqlite: 'REAL', sqlserver: 'FLOAT' }[dialect];
    return dialect === 'sqlserver' ? 'NVARCHAR(MAX)' : 'TEXT';
  };
  const create = withCreate ? `CREATE TABLE ${target} (\n${columns.map((column) => `  ${quote(column)} ${type(column)}`).join(',\n')}\n);\n\n` : '';
  // SQL Server accepts at most 1,000 rows in one VALUES list.
  const batches: string[] = [];
  for (let start = 0; start < rows.length; start += 1000) {
    batches.push(`INSERT INTO ${target} (${columns.map(quote).join(', ')}) VALUES\n` + rows.slice(start, start + 1000).map((row) => `  (${columns.map((column) => literal(Object.hasOwn(row, column) ? row[column] : null)).join(', ')})`).join(',\n') + ';');
  }
  return create + batches.join('\n\n');
}

/** CSV text stays text unless it is a plain number that survives a round trip, so `007` and long IDs are not changed. */
export const csvValue = (value: string): Json => value === '' ? null : /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) && String(Number(value)) === value ? Number(value) : /^(?:true|false)$/i.test(value) ? value.toLowerCase() === 'true' : value;

const sample = '{\n  "user": { "name": "Ana", "tags": ["admin", "beta"] },\n  "active": true,\n  "age": 31\n}';
const json = (example = sample): Field => ({ id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste JSON…', 'Dán JSON…'], example });
const table: Field = { id: 'table', kind: 'text', label: ['Table name', 'Tên bảng'], initial: 'my_table' };
const dialect: Field = { id: 'dialect', kind: 'select', label: ['Database', 'Cơ sở dữ liệu'], options: [['postgresql', 'PostgreSQL'], ['mysql', 'MySQL'], ['sqlite', 'SQLite'], ['sqlserver', 'SQL Server']] };
const create: Field = { id: 'create', kind: 'check', label: ['Add CREATE TABLE', 'Thêm CREATE TABLE'] };
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const short = (value: Json | undefined) => { const text = value === undefined ? '' : JSON.stringify(value); return text.length > 200 ? text.slice(0, 200) + '…' : text; };

export const modes: readonly Mode[] = [
  { id: 'json-validator', textless: true, fields: [json()], run: (values, { t, num }) => {
    const value = parseJson(values.text);
    let keys = 0, depth = 0;
    const walk = (node: Json, level: number): void => { depth = Math.max(depth, level); if (typeof node === 'object' && node) { if (!Array.isArray(node)) keys += Object.keys(node).length; Object.values(node).forEach((item) => walk(item, level + 1)); } };
    walk(value, 0);
    return { rows: [[['Result', 'Kết quả'], t(['Valid JSON', 'JSON hợp lệ'])], [['Top level', 'Cấp ngoài cùng'], Array.isArray(value) ? `array (${value.length})` : value === null ? 'null' : typeof value], [['Keys', 'Số khóa'], num(keys)], [['Depth', 'Độ sâu'], num(depth)]] };
  } },
  { id: 'json-minifier', fields: [json()], run: (values, { num }) => {
    const text = JSON.stringify(parseJson(values.text));
    const [before, after] = [values.text, text].map((item) => new TextEncoder().encode(item).length);
    return { text, note: [`${num(before)} → ${num(after)} bytes (${num((1 - after / before) * 100, 1)}% smaller).`, `${num(before)} → ${num(after)} byte (nhỏ hơn ${num((1 - after / before) * 100, 1)}%).`] };
  } },
  { id: 'json-sort-keys', fields: [json(), { id: 'descending', kind: 'check', label: ['Z to A', 'Từ Z đến A'] }], run: (values) => ({ text: pretty(sortKeys(parseJson(values.text), values.descending === '1')) }) },
  { id: 'json-flatten', fields: [json()], run: (values) => ({ text: pretty(flatten(parseJson(values.text))) }) },
  { id: 'json-unflatten', fields: [json('{\n  "user.name": "Ana",\n  "user.tags[0]": "admin"\n}')], run: (values) => ({ text: pretty(unflatten(parseJson(values.text))) }) },
  { id: 'json-diff', textless: true, fields: [{ ...json(), id: 'before', label: ['Before', 'Trước'] }, { ...json('{\n  "active": false,\n  "user": { "name": "Ana", "tags": ["admin"] },\n  "city": "Hue"\n}'), id: 'after', label: ['After', 'Sau'] }],
    run: (values, { t }) => {
      const differences = diffJson(parseJson(values.before), parseJson(values.after));
      if (!differences.length) return { note: ['The two documents are the same.', 'Hai tài liệu giống nhau.'] };
      const kinds = { added: ['Added', 'Thêm'], removed: ['Removed', 'Xóa'], changed: ['Changed', 'Đổi'] } as const;
      return { table: { head: [['Path', 'Đường dẫn'], ['Change', 'Thay đổi'], ['Before', 'Trước'], ['After', 'Sau']], rows: differences.map((item) => [item.path, t(kinds[item.kind]), short(item.before), short(item.after)]) } };
    } },
  { id: 'json-to-typescript', fields: [json(), { id: 'root', kind: 'text', label: ['Type name', 'Tên kiểu'], initial: 'Root' }], run: (values) => ({ text: toTypeScript(parseJson(values.text), values.root) }) },
  { id: 'json-schema-generator', fields: [json()], run: (values) => ({ text: pretty(toSchema(parseJson(values.text))) }) },
  { id: 'json-viewer', textless: true, fields: [json(), { id: 'filter', kind: 'text', optional: true, label: ['Filter', 'Lọc'], placeholder: ['Key, path or value…', 'Khóa, đường dẫn hoặc giá trị…'] }], run: (values, { num }) => {
    const rows: string[][] = [], wanted = (values.filter ?? '').trim().toLowerCase();
    const walk = (value: Json, path: string) => {
      const inside = typeof value === 'object' && value !== null, size = inside ? Object.keys(value).length : 0;
      rows.push([path, value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value, inside ? Array.isArray(value) ? `[${size}]` : `{${size}}` : short(value)]);
      if (inside) for (const [key, item] of Object.entries(value)) walk(item as Json, path + (Array.isArray(value) ? `[${key}]` : /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? '.' + key : `[${JSON.stringify(key)}]`));
    };
    walk(parseJson(values.text), '$');
    const found = wanted ? rows.filter((row) => row.join(' ').toLowerCase().includes(wanted)) : rows;
    return { table: { head: [['Path', 'Đường dẫn'], ['Type', 'Kiểu'], ['Value', 'Giá trị']], rows: found }, note: [`${num(found.length)} of ${num(rows.length)} values.`, `${num(found.length)} trên ${num(rows.length)} giá trị.`] };
  } },
  { id: 'jsonpath-tester', fields: [{ id: 'path', kind: 'text', label: 'JSONPath', example: '$.books[?@.price < 10].title' }, json('{\n  "books": [\n    { "title": "Tea at Noon", "price": 8 },\n    { "title": "The Long Road", "price": 14 }\n  ]\n}'), { id: 'paths', kind: 'check', label: ['Show where each match is', 'Hiện vị trí từng kết quả'] }], run: (values, { num }) => {
    const found = queryJson(parseJson(values.text), values.path.trim());
    return { text: pretty(found.map(({ value }) => value)), table: values.paths === '1' ? { head: [['Path', 'Đường dẫn'], ['Value', 'Giá trị']], rows: found.map(({ path, value }) => [path, short(value)]) } : undefined, note: [`${num(found.length)} matches.`, `${num(found.length)} kết quả.`] };
  } },
  { id: 'json-to-sql', fields: [json('[\n  { "id": 1, "name": "Ana", "active": true },\n  { "id": 2, "name": "O\'Neil", "active": false }\n]'), table, dialect, create], run: (values) => {
    const value = parseJson(values.text);
    const rows = Array.isArray(value) ? value : [value];
    if (!rows.every(isObject)) throw new InputError('Enter an object or an array of objects.', 'Hãy nhập một object hoặc một mảng object.');
    return { text: toInsert(rows, values.table, values.dialect as Dialect, values.create === '1') };
  } },
  { id: 'csv-to-sql', fields: [{ ...json("id,name,active\n1,Ana,true\n2,O'Neil,false"), placeholder: ['Paste CSV with a header row…', 'Dán CSV có dòng tiêu đề…'] }, table, dialect, create], run: (values) => {
    const parsed = Papa.parse<string[]>(values.text.trim(), { skipEmptyLines: 'greedy' });
    const [head = [], ...body] = parsed.data;
    const names = head.map((name) => name.trim());
    if (names.some((name) => !name) || new Set(names).size !== names.length) throw new InputError('Every column needs its own name in the first row.', 'Mỗi cột cần một tên riêng ở dòng đầu.');
    const bad = body.findIndex((row) => row.length !== names.length);
    if (bad >= 0) throw new InputError(`Row ${bad + 2} has ${body[bad].length} values, but there are ${names.length} columns.`, `Dòng ${bad + 2} có ${body[bad].length} giá trị, nhưng có ${names.length} cột.`);
    return { text: toInsert(body.map((row) => Object.fromEntries(names.map((name, index) => [name, csvValue(row[index])]))), values.table, values.dialect as Dialect, values.create === '1') };
  } },
];
