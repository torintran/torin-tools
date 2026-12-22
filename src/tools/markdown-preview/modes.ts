import TurndownService from 'turndown';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { formatMarkdown, headings, renderPreview, toHtml, walk } from './markdown.ts';

const sample = '# Release notes\n\nVersion **2.0** adds [search](https://example.com/search) and:\n\n- [x] Dark mode\n- [ ] Export to `CSV`\n\n## Prices\n\n| Plan | Cost |\n| --- | ---: |\n| Free | 0 |\n| Team | 12 |\n\n> Thanks for the feedback!';
const input = (example = sample): Field => ({ id: 'text', kind: 'area', label: ['Markdown', 'Markdown'], placeholder: ['Type or paste Markdown…', 'Gõ hoặc dán Markdown…'], example });
export const modes: readonly Mode[] = [
  { id: 'markdown-preview', textless: true, fields: [input()], run: (values) => ({ html: renderPreview(values.text), text: toHtml(values.text), file: { name: 'document.html', type: 'text/html;charset=utf-8' } }) },
  { id: 'markdown-to-html', fields: [input()], run: (values) => ({ text: toHtml(values.text), file: { name: 'document.html', type: 'text/html;charset=utf-8' }, note: ['Raw HTML in the Markdown is kept. Clean it before you publish text from someone else.', 'HTML có sẵn trong Markdown được giữ nguyên. Hãy lọc lại trước khi đăng nội dung của người khác.'] }) },
  { id: 'html-to-markdown', fields: [{ id: 'html', kind: 'area', label: 'HTML', placeholder: ['Paste HTML…', 'Dán HTML…'], example: '<h1>Hello</h1>\n<p>Read the <a href="https://example.com">guide</a>, <strong>please</strong>.</p>\n<ul><li>One</li><li>Two</li></ul>' }], run: (values) => {
    const service = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
    service.remove(['script', 'style']);
    return { text: service.turndown(values.html).replace(/^(\s*(?:-|\d+\.)) {2,3}/gm, '$1 '), file: { name: 'document.md', type: 'text/markdown;charset=utf-8' } };
  } },
  { id: 'markdown-table-of-contents', fields: [input(), { id: 'from', kind: 'number', label: ['From heading level', 'Từ cấp tiêu đề'], initial: '1', min: 1, max: 6 }, { id: 'to', kind: 'number', label: ['To heading level', 'Đến cấp tiêu đề'], initial: '3', min: 1, max: 6 }], run: (values) => {
    const items = headings(values.text).filter(({ depth }) => depth >= Number(values.from) && depth <= Number(values.to));
    if (!items.length) throw new InputError('There are no headings at these levels.', 'Không có tiêu đề nào ở các cấp này.');
    const base = Math.min(...items.map(({ depth }) => depth));
    return { text: items.map(({ depth, title, anchor }) => '  '.repeat(depth - base) + `- [${title.replace(/([[\]])/g, '\\$1')}](#${anchor})`).join('\n'), note: ['Anchors follow GitHub’s rules.', 'Liên kết neo theo quy tắc của GitHub.'] };
  } },
  { id: 'markdown-link-extractor', textless: true, fields: [input()], run: (values, { t }) => {
    const rows: string[][] = [];
    walk(values.text, (token) => { if (token.type === 'link' || token.type === 'image') rows.push([t(token.type === 'link' ? ['Link', 'Liên kết'] : ['Image', 'Ảnh']), String(token.text), String(token.href)]); });
    return { table: { head: [['Type', 'Loại'], ['Text', 'Chữ'], 'URL'], rows } };
  } },
  { id: 'markdown-formatter', fields: [input('#  Title #\nText   \n*  one\n+ two\n\n\n\n## Next\nMore'), { id: 'bullet', kind: 'select', label: ['List marker', 'Dấu đầu dòng'], options: [['-', '-'], ['*', '*'], ['+', '+']] }], run: (values) => ({ text: formatMarkdown(values.text, values.bullet) }) },
];
