import { InputError, type Field, type L, type Mode, type Values } from '../../shared/quick-tool/types.ts';
import { chartSvg, columnType, findColumn, isNumber, readRows, readTable, separators, writeTable, type Table } from './csv.ts';

const sample = 'name,city,amount,date\nAna Tran,Hue,120,2026-01-05\nBo Le,Da Nang,85,2026-01-09\nAna Tran,Hue,120,2026-01-05\n Chi Vo ,,240,2026-02-11';
const input = (example = sample): Field => ({ id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste CSV with a header row…', 'Dán CSV có dòng tiêu đề…'], example });
const column = (id: string, label: L, example: string, optional = false): Field => ({ id, kind: 'text', label, example, optional, hint: ['Name or number', 'Tên hoặc số thứ tự'] });
const check = (id: string, en: string, vi: string, initial = '0'): Field => ({ id, kind: 'check', label: [en, vi], initial });
const separatorOptions = [['comma', ['Comma ,', 'Dấu phẩy ,']], ['semicolon', ['Semicolon ;', 'Chấm phẩy ;']], ['tab', 'Tab'], ['pipe', ['Pipe |', 'Dấu gạch đứng |']]] as const;
const output: Field = { id: 'output', kind: 'select', label: ['Output separator', 'Dấu phân cách đầu ra'], options: separatorOptions };
const file = { name: 'data.csv', type: 'text/csv;charset=utf-8' };
const csv = (table: Pick<Table, 'head' | 'rows'>, delimiter: string, note?: L) => ({ text: writeTable(table, delimiter), note, file: delimiter === '\t' ? { name: 'data.tsv', type: 'text/tab-separated-values;charset=utf-8' } : file });
const key = (row: readonly string[]) => JSON.stringify(row);
const columnsOf = (values: Values, table: Table) => values.columns?.trim() ? values.columns.split(',').map((name) => findColumn(table.head, name)) : table.head.map((_, index) => index);

function compare(a: string, b: string, numeric: boolean) {
  // Blanks go last in either direction, so they are handled by the caller.
  return numeric ? Number(a) - Number(b) : a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
}

export const modes: readonly Mode[] = [
  { id: 'csv-cleaner', fields: [input(), check('trim', 'Trim spaces in cells', 'Cắt khoảng trắng trong ô', '1'), check('dedupe', 'Remove duplicate rows', 'Xóa dòng trùng', '1'), check('blank', 'Remove empty rows', 'Xóa dòng trống', '1'), check('headers', 'snake_case headers', 'Tiêu đề dạng snake_case')],
    run: (values, { num }) => {
      const table = readTable(values.text);
      const before = readRows(values.text).rows.length - 1;
      const seen = new Set<string>();
      const clean = (cell: string) => values.trim === '1' ? cell.trim().replace(/[ \t\u00a0]+/g, ' ') : cell;
      const head = table.head.map(clean).map((name) => values.headers === '1' ? name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '') : name);
      const rows = table.rows.map((row) => row.map(clean)).filter((row) => {
        if (values.blank === '1' && row.every((cell) => !cell)) return false;
        if (values.dedupe !== '1') return true;
        const id = key(row);
        return seen.has(id) ? false : Boolean(seen.add(id));
      });
      return csv({ head, rows }, table.delimiter, [`${num(before)} rows in, ${num(rows.length)} rows out.`, `Vào ${num(before)} dòng, ra ${num(rows.length)} dòng.`]);
    } },
  { id: 'csv-analyzer', textless: true, fields: [input()], run: (values, { num, t }) => {
    const { head, rows } = readTable(values.text);
    const types = { number: ['Number', 'Số'], text: ['Text', 'Chữ'], date: ['Date', 'Ngày'], boolean: 'Boolean', empty: ['Empty', 'Trống'] } as const;
    return { note: [`${num(rows.length)} rows, ${num(head.length)} columns.`, `${num(rows.length)} dòng, ${num(head.length)} cột.`],
      table: { head: [['Column', 'Cột'], ['Type', 'Kiểu'], ['Filled', 'Có dữ liệu'], ['Empty', 'Trống'], ['Unique', 'Khác nhau'], ['Minimum', 'Nhỏ nhất'], ['Maximum', 'Lớn nhất'], ['Average', 'Trung bình']], rows: head.map((name, index) => {
        const all = rows.map((row) => row[index]), filled = all.filter((value) => value.trim()), type = columnType(all);
        const numbers = type === 'number' ? filled.map(Number) : [];
        const sorted = type === 'date' ? [...filled].sort() : [];
        const low = numbers.length ? num(numbers.reduce((a, b) => Math.min(a, b))) : sorted[0] ?? '–', high = numbers.length ? num(numbers.reduce((a, b) => Math.max(a, b))) : sorted.at(-1) ?? '–';
        return [name, t(types[type]), num(filled.length), num(all.length - filled.length), num(new Set(filled).size), low, high, numbers.length ? num(numbers.reduce((a, b) => a + b, 0) / numbers.length, 4) : '–'];
      }) } };
  } },
  { id: 'csv-validator', textless: true, fields: [input('id,name\n1,Ana\n2\n3,Chi,extra')], run: (values, { num, t }) => {
    const { rows, delimiter, errors } = readRows(values.text);
    const width = rows[0]?.length ?? 0;
    const problems: string[][] = errors.map(({ row }) => [num((row ?? 0) + 1), t(['A quote is not closed or misplaced', 'Dấu nháy bị thiếu hoặc đặt sai'])]);
    const names = new Map<string, number>();
    (rows[0] ?? []).forEach((name, index) => {
      if (!name.trim()) problems.push(['1', t([`Column ${index + 1} has no name`, `Cột ${index + 1} không có tên`])]);
      else if (names.has(name)) problems.push(['1', t([`Column name “${name}” is repeated`, `Tên cột “${name}” bị lặp`])]);
      names.set(name, index);
    });
    rows.slice(1).forEach((row, index) => { if (row.length !== width) problems.push([num(index + 2), row.length === 1 && !row[0] ? t(['Empty row', 'Dòng trống']) : t([`${row.length} cells, expected ${width}`, `Có ${row.length} ô, cần ${width}`])]); });
    const shown = { ',': ['Comma', 'Dấu phẩy'], ';': ['Semicolon', 'Chấm phẩy'], '\t': 'Tab', '|': ['Pipe', 'Gạch đứng'] }[delimiter] as L | undefined;
    return { rows: [[['Result', 'Kết quả'], problems.length ? t([`${num(problems.length)} problems`, `${num(problems.length)} lỗi`]) : t(['Valid CSV', 'CSV hợp lệ'])], [['Separator', 'Dấu phân cách'], shown ? t(shown) : delimiter], [['Rows', 'Số dòng'], num(Math.max(0, rows.length - 1))], [['Columns', 'Số cột'], num(width)]],
      table: problems.length ? { head: [['Row', 'Dòng'], ['Problem', 'Lỗi']], rows: problems } : undefined };
  } },
  { id: 'csv-duplicate-finder', fields: [input(), { id: 'columns', kind: 'text', optional: true, label: ['Compare these columns', 'So theo các cột'], hint: ['Separated by commas; blank for the whole row', 'Cách nhau bằng dấu phẩy; để trống để so cả dòng'], placeholder: 'name, city' },
    { id: 'show', kind: 'select', label: ['Show', 'Hiện'], options: [['duplicates', ['Repeated rows', 'Các dòng lặp']], ['unique', ['Table without repeats', 'Bảng đã bỏ dòng lặp']]] }],
  run: (values, { num }) => {
    const table = readTable(values.text), at = columnsOf(values, table), counts = new Map<string, number>(), seen = new Set<string>();
    const id = (row: readonly string[]) => key(at.map((index) => row[index]));
    for (const row of table.rows) counts.set(id(row), (counts.get(id(row)) ?? 0) + 1);
    const extra = table.rows.length - counts.size;
    const rows = table.rows.filter((row) => values.show === 'duplicates' ? counts.get(id(row))! > 1 : seen.has(id(row)) ? false : Boolean(seen.add(id(row))));
    return csv({ head: table.head, rows }, table.delimiter, [`${num(extra)} repeated rows found.`, `Tìm thấy ${num(extra)} dòng lặp.`]);
  } },
  { id: 'csv-missing-values', fields: [input(), { id: 'action', kind: 'select', label: ['Action', 'Thao tác'], options: [['fill', ['Fill empty cells', 'Điền ô trống']], ['drop', ['Remove rows with empty cells', 'Xóa dòng có ô trống']], ['only', ['Keep only rows with empty cells', 'Chỉ giữ dòng có ô trống']]] },
    { id: 'value', kind: 'text', optional: true, label: ['Fill with', 'Điền bằng'], initial: 'N/A' }, { id: 'columns', kind: 'text', optional: true, label: ['Only these columns', 'Chỉ các cột'], placeholder: 'city' }],
  run: (values, { num }) => {
    const table = readTable(values.text), at = new Set(columnsOf(values, table));
    const missing = (row: readonly string[]) => row.some((cell, index) => at.has(index) && !cell.trim());
    const empty = table.rows.reduce((total, row) => total + row.filter((cell, index) => at.has(index) && !cell.trim()).length, 0);
    const rows = values.action === 'fill' ? table.rows.map((row) => row.map((cell, index) => at.has(index) && !cell.trim() ? values.value ?? '' : cell)) : table.rows.filter((row) => missing(row) === (values.action === 'only'));
    return csv({ head: table.head, rows }, table.delimiter, [`${num(empty)} empty cells found.`, `Tìm thấy ${num(empty)} ô trống.`]);
  } },
  { id: 'csv-sort-filter', fields: [input(), column('sort', ['Sort by column', 'Sắp xếp theo cột'], 'amount', true), { id: 'direction', kind: 'select', label: ['Direction', 'Thứ tự'], options: [['asc', ['Ascending', 'Tăng dần']], ['desc', ['Descending', 'Giảm dần']]] },
    column('filter', ['Filter column', 'Lọc theo cột'], 'city', true), { id: 'test', kind: 'select', label: ['Condition', 'Điều kiện'], options: [['contains', ['contains', 'chứa']], ['equals', ['equals', 'bằng']], ['not', ['does not contain', 'không chứa']], ['more', ['is more than', 'lớn hơn']], ['less', ['is less than', 'nhỏ hơn']], ['empty', ['is empty', 'trống']], ['filled', ['is not empty', 'không trống']]] },
    { id: 'value', kind: 'text', optional: true, label: ['Filter value', 'Giá trị lọc'], example: 'hue' }],
  run: (values, { num }) => {
    const table = readTable(values.text);
    let rows = table.rows;
    if (values.filter?.trim()) {
      const at = findColumn(table.head, values.filter), wanted = (values.value ?? '').toLowerCase();
      rows = rows.filter((row) => {
        const cell = row[at].toLowerCase();
        switch (values.test) {
          case 'equals': return cell.trim() === wanted.trim();
          case 'not': return !cell.includes(wanted);
          case 'more': return isNumber(cell) && Number(cell) > Number(wanted);
          case 'less': return isNumber(cell) && Number(cell) < Number(wanted);
          case 'empty': return !cell.trim();
          case 'filled': return Boolean(cell.trim());
          default: return cell.includes(wanted);
        }
      });
    }
    if (values.sort?.trim()) {
      const at = findColumn(table.head, values.sort), numeric = columnType(rows.map((row) => row[at])) === 'number', sign = values.direction === 'desc' ? -1 : 1;
      rows = [...rows].sort((a, b) => !a[at].trim() || !b[at].trim() ? Number(!a[at].trim()) - Number(!b[at].trim()) : sign * compare(a[at], b[at], numeric));
    }
    return csv({ head: table.head, rows }, table.delimiter, [`${num(rows.length)} of ${num(table.rows.length)} rows.`, `${num(rows.length)} trong ${num(table.rows.length)} dòng.`]);
  } },
  { id: 'csv-split-column', fields: [input(), column('column', ['Column to split', 'Cột cần tách'], 'name'), { id: 'by', kind: 'text', label: ['Split at', 'Tách tại'], example: 'space', placeholder: '-', hint: ['Type “space” for a space', 'Gõ “space” nếu là dấu cách'] }, { id: 'names', kind: 'text', optional: true, label: ['New column names', 'Tên cột mới'], placeholder: 'first, last' }],
    run: (values) => {
      const table = readTable(values.text), at = findColumn(table.head, values.column), by = values.by.trim().toLowerCase() === 'space' ? /\s+/ : values.by;
      const pieces = table.rows.map((row) => row[at].trim().split(by).map((part) => part.trim()));
      const width = pieces.reduce((most, row) => Math.max(most, row.length), 1), names = (values.names ?? '').split(',').map((name) => name.trim());
      const fresh = Array.from({ length: width }, (_, index) => names[index] || `${table.head[at]}_${index + 1}`);
      const splice = (row: readonly string[], parts: readonly string[]) => [...row.slice(0, at), ...fresh.map((_, index) => parts[index] ?? ''), ...row.slice(at + 1)];
      return csv({ head: splice(table.head, fresh), rows: table.rows.map((row, index) => splice(row, pieces[index])) }, table.delimiter);
    } },
  { id: 'csv-merge-columns', fields: [input(), { id: 'columns', kind: 'text', label: ['Columns to merge', 'Các cột cần gộp'], example: 'name, city', hint: ['Separated by commas', 'Cách nhau bằng dấu phẩy'] }, { id: 'glue', kind: 'text', optional: true, label: ['Join with', 'Nối bằng'], initial: ' - ' }, { id: 'name', kind: 'text', label: ['New column name', 'Tên cột mới'], initial: 'merged' }, check('keep', 'Keep the original columns', 'Giữ các cột gốc')],
    run: (values) => {
      const table = readTable(values.text), at = columnsOf(values, table), first = Math.min(...at), keep = values.keep === '1';
      const build = (row: readonly string[], merged: string) => row.flatMap((cell, index) => [...(index === first ? [merged] : []), ...(keep || !at.includes(index) ? [cell] : [])]);
      return csv({ head: build(table.head, values.name), rows: table.rows.map((row) => build(row, at.map((index) => row[index].trim()).filter(Boolean).join(values.glue ?? ''))) }, table.delimiter);
    } },
  { id: 'csv-delimiter-converter', fields: [input(), output], run: (values) => csv(readTable(values.text), separators[values.output as keyof typeof separators]) },
  { id: 'csv-to-tsv', fields: [input()], run: (values) => csv(readTable(values.text), '\t') },
  { id: 'tsv-to-csv', fields: [input('name\tcity\nAna\tHue\nBo\t"Da Nang, VN"')], run: (values) => csv(readTable(values.text, '\t'), ',') },
  { id: 'csv-to-markdown-table', fields: [input()], run: (values) => {
    const { head, rows } = readTable(values.text), cell = (value: string) => value.trim().replaceAll('|', '\\|').replace(/\r?\n/g, '<br>');
    const all = [head, ...rows].map((row) => row.map(cell)), widths = head.map((_, index) => Math.min(60, all.reduce((most, row) => Math.max(most, row[index].length), 3)));
    const line = (row: readonly string[]) => '| ' + row.map((value, index) => value.padEnd(widths[index])).join(' | ') + ' |';
    return { text: [line(all[0]), '| ' + widths.map((width) => '-'.repeat(width)).join(' | ') + ' |', ...all.slice(1).map(line)].join('\n') };
  } },
  { id: 'csv-chart-maker', textless: true, fields: [input('month,sales\nJan,120\nFeb,150\nMar,90\nApr,210\nMay,180'), column('label', ['Label column', 'Cột nhãn'], 'month', true), column('value', ['Value column', 'Cột giá trị'], 'sales', true),
    { id: 'kind', kind: 'select', label: ['Chart', 'Biểu đồ'], options: [['bar', ['Bars', 'Cột']], ['line', ['Line', 'Đường']]] }, { id: 'title', kind: 'text', optional: true, label: ['Title', 'Tiêu đề'] }],
  run: (values, { num }) => {
    const { head, rows } = readTable(values.text);
    const auto = head.findIndex((_, index) => columnType(rows.map((row) => row[index])) === 'number');
    const at = values.value?.trim() ? findColumn(head, values.value) : auto;
    if (at < 0) throw new InputError('There is no column with only numbers.', 'Không có cột nào toàn là số.');
    const label = values.label?.trim() ? findColumn(head, values.label) : at === 0 ? 1 : 0;
    const points = rows.filter((row) => isNumber(row[at])).map((row) => ({ label: row[label] ?? '', value: Number(row[at]) }));
    if (!points.length) throw new InputError('The value column has no numbers.', 'Cột giá trị không có số.');
    if (points.length > 500) throw new InputError('Charts show at most 500 rows.', 'Biểu đồ hiện tối đa 500 dòng.');
    const title = values.title?.trim() || head[at];
    return { svg: { markup: chartSvg(points, { kind: values.kind, title, format: (value) => num(value, 3) }), name: 'chart', alt: [`Chart of ${title}, ${points.length} values`, `Biểu đồ ${title}, ${points.length} giá trị`] } };
  } },
];
