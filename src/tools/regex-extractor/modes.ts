import { createWorkerRunner, WorkerSupersededError, WorkerTimeoutError } from '../../shared/run-in-worker.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { runRegex, type RegexJob, type RegexResult } from '../regex-tester/regex.ts';
import { library } from './library.ts';

// The pattern runs in a worker with a time limit, so a slow pattern cannot freeze the page.
let runner: ReturnType<typeof createWorkerRunner<RegexJob, RegexResult>> | undefined;
async function match(pattern: string, flags: string, text: string): Promise<RegexResult> {
  try {
    if (typeof Worker === 'undefined') return runRegex({ pattern, flags, text });
    runner ??= createWorkerRunner<RegexJob, RegexResult>(() => new Worker(new URL('../regex-tester/worker.ts', import.meta.url), { type: 'module' }), 2000);
    return await runner.run({ pattern, flags, text });
  } catch (error) {
    if (error instanceof WorkerSupersededError) throw error;
    if (error instanceof WorkerTimeoutError) throw new InputError('The pattern took more than 2 seconds. Make it more specific.', 'Biểu thức chạy quá 2 giây. Hãy viết cụ thể hơn.');
    const message = error instanceof Error ? error.message : String(error);
    throw new InputError('Invalid pattern: ' + message, 'Biểu thức không hợp lệ: ' + message);
  }
}
const text = (example: readonly [string, string] | string): Field => ({ id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste text…', 'Dán văn bản…'], example });
const ignoreCase: Field = { id: 'ignoreCase', kind: 'check', label: ['Ignore case', 'Không phân biệt hoa thường'] };
const flags = (value: string) => 'gmu' + (value === '1' ? 'i' : '');

export const modes: readonly Mode[] = [
  { id: 'regex-extractor', fields: [{ id: 'pattern', kind: 'text', label: ['Regular expression', 'Biểu thức chính quy'], example: '(\\w+)@(\\w+\\.com)' }, { id: 'group', kind: 'number', label: ['Capture group', 'Nhóm bắt'], hint: ['0 is the whole match', '0 là toàn bộ kết quả khớp'], initial: '0', min: 0, max: 99 }, text('ana@example.com, bo@test.com'), ignoreCase, { id: 'unique', kind: 'check', label: ['No repeats', 'Bỏ kết quả trùng'] }],
    run: async (values, { num }) => {
      const result = await match(values.pattern, flags(values.ignoreCase), values.text), group = Math.floor(Number(values.group));
      if (group > result.groupCount) throw new InputError(`The pattern has ${result.groupCount} groups.`, `Biểu thức có ${result.groupCount} nhóm.`);
      let found = result.matches.map((item) => group ? item.groups[group - 1].value ?? '' : item.value);
      if (values.unique === '1') found = [...new Set(found)];
      return { text: found.join('\n'), note: [`${num(found.length)} found${result.truncated ? '; only the first 1,000 are shown' : ''}.`, `Tìm thấy ${num(found.length)}${result.truncated ? '; chỉ hiện 1.000 kết quả đầu' : ''}.`] };
    } },
  { id: 'regex-splitter', fields: [{ id: 'pattern', kind: 'text', label: ['Split at (regular expression)', 'Tách tại (biểu thức chính quy)'], example: '[,;]\\s*' }, text('red, green;blue,  yellow'), ignoreCase, { id: 'empty', kind: 'check', label: ['Drop empty parts', 'Bỏ phần trống'], initial: '1' }],
    run: async (values, { num }) => {
      const result = await match(values.pattern, flags(values.ignoreCase), values.text);
      if (result.truncated) throw new InputError('The pattern matches more than 1,000 times. Split a shorter text.', 'Biểu thức khớp hơn 1.000 lần. Hãy tách đoạn ngắn hơn.');
      const parts: string[] = [];
      let at = 0;
      for (const { index, end } of result.matches) { if (end === index) continue; parts.push(values.text.slice(at, index)); at = end; }
      parts.push(values.text.slice(at));
      const kept = values.empty === '1' ? parts.filter((part) => part.trim()) : parts;
      return { text: kept.join('\n'), note: [`${num(kept.length)} parts.`, `${num(kept.length)} phần.`] };
    } },
  { id: 'regex-library', wide: true, fields: [{ id: 'search', kind: 'text', optional: true, label: ['Search', 'Tìm'], placeholder: ['email, date, phone…', 'email, ngày, điện thoại…'] }], run: (values, { t }) => {
    const wanted = (values.search ?? '').trim().toLowerCase();
    return { table: { head: [['Matches', 'Khớp với'], ['Pattern', 'Biểu thức'], ['Example', 'Ví dụ']], rows: library.filter(([name]) => (typeof name === 'string' ? name : name.join(' ')).toLowerCase().includes(wanted)).map(([name, pattern, example]) => [t(name), pattern, example]) }, note: ['Good for finding text and first checks; a match is not proof that a value is valid.', 'Dùng để tìm và kiểm tra sơ bộ; khớp chưa chắc giá trị đã hợp lệ.'] };
  } },
];
