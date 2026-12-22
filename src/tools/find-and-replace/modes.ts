import { InputError, type Mode } from '../../shared/quick-tool/types.ts';

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');

export function replaceText(text: string, find: string, replacement: string, { regex, ignoreCase, wholeWord }: { regex: boolean; ignoreCase: boolean; wholeWord: boolean }) {
  let source = regex ? find : escape(find);
  if (wholeWord) source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  let pattern: RegExp;
  try {
    pattern = new RegExp(source, 'gmu' + (ignoreCase ? 'i' : ''));
  } catch {
    throw new InputError('This regular expression is not valid.', 'Biểu thức chính quy không hợp lệ.');
  }
  const count = [...text.matchAll(pattern)].length;
  // A plain search inserts the replacement as typed: `$1` has no meaning there.
  return { count, text: regex ? text.replace(pattern, replacement.replace(/\\n/g, '\n').replace(/\\t/g, '\t')) : text.replace(pattern, () => replacement) };
}

export const modes: readonly Mode[] = [{ id: 'find-and-replace', fields: [
  { id: 'find', kind: 'text', label: ['Find', 'Tìm'], example: ['cat', 'mèo'] },
  { id: 'replacement', kind: 'text', optional: true, label: ['Replace with', 'Thay bằng'], example: ['dog', 'chó'], placeholder: ['Leave blank to delete', 'Để trống để xóa'] },
  { id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste text…', 'Dán văn bản…'], example: ['A cat met another cat.', 'Một con mèo gặp một con mèo khác.'] },
  { id: 'ignoreCase', kind: 'check', label: ['Ignore case', 'Không phân biệt hoa thường'], initial: '1' },
  { id: 'wholeWord', kind: 'check', label: ['Whole words only', 'Chỉ khớp cả từ'] },
  { id: 'regex', kind: 'check', label: ['Regular expression', 'Biểu thức chính quy'] },
], run: (values) => {
  const result = replaceText(values.text, values.find, values.replacement ?? '', { regex: values.regex === '1', ignoreCase: values.ignoreCase === '1', wholeWord: values.wholeWord === '1' });
  return { text: result.text, note: [`${result.count} replacements.`, `Đã thay ${result.count} chỗ.`] };
} }];
