import type { FileMode } from '../../shared/file-tool/types.ts';
import { stem } from '../../shared/image/files.ts';
import { InputError, type L } from '../../shared/quick-tool/types.ts';

const base = { accept: '.docx', hint: ['A Word .docx file. The old .doc format is not supported.', 'Tệp Word .docx. Không hỗ trợ định dạng .doc cũ.'] satisfies L };
async function read(file: File) {
  const { docxToHtml } = await import('./docx.ts');
  try { return await docxToHtml(file); } catch { throw new InputError(`“${file.name}” is not a Word .docx file, or it is damaged.`, `“${file.name}” không phải tệp Word .docx hoặc đã bị hỏng.`); }
}
export const modes: readonly FileMode[] = [
  { ...base, id: 'docx-converter', fields: [], async run([file]) { const html = (await read(file)).replace(/<(t[dh])([^>]*)><p>((?:(?!<\/?p>).)*)<\/p><\/\1>/g, '<$1$2>$3</$1>').replace(/(<\/(?:p|h\d|ul|ol|table|tr|li|blockquote)>|<(?:ul|ol|table|tbody|tr)>)/g, '$1\n'); return { text: html, textFile: { name: stem(file.name) + '.html', type: 'text/html' } }; } },
  { ...base, id: 'docx-to-markdown', fields: [], async run([file]) {
    const { default: Turndown } = await import('turndown'), { gfmTables } = await import('./tables.ts'), service = new Turndown({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
    gfmTables(service);
    return { text: service.turndown((await read(file)).replace(/<img [^>]*>/g, '')).replace(/^(\s*(?:-|\d+\.)) {2,3}/gm, '$1 '), textFile: { name: stem(file.name) + '.md', type: 'text/markdown' }, note: ['Pictures are left out.', 'Ảnh không được đưa vào.'] };
  } },
  { ...base, id: 'docx-to-text', fields: [], async run([file]) {
    const { body } = new DOMParser().parseFromString((await read(file)).replace(/<br>/g, '\n').replace(/<\/(?:p|h\d|li|tr)>/g, '\n$&').replace(/<\/t[dh]>/g, '\t$&'), 'text/html');
    return { text: (body.textContent ?? '').replace(/\n\t/g, '\t').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), textFile: { name: stem(file.name) + '.txt', type: 'text/plain' } };
  } },
];
