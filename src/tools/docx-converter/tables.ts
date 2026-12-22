import type TurndownService from 'turndown';

/** Tables as Markdown rows. The first row becomes the header, because Markdown tables must have one. */
export function gfmTables(service: TurndownService) {
  service.addRule('cell', { filter: ['td', 'th'], replacement: (content) => ` ${content.trim().replace(/\s*\n+\s*/g, '<br>').replace(/\|/g, '\\|')} |` });
  service.addRule('row', { filter: 'tr', replacement: (content, node) => {
    const row = node as HTMLTableRowElement, first = row === row.closest('table')?.querySelector('tr');
    return '\n|' + content + (first ? '\n|' + ' --- |'.repeat(row.children.length) : '');
  } });
  service.addRule('table', { filter: 'table', replacement: (content) => '\n\n' + content.trim() + '\n\n' });
  service.addRule('section', { filter: ['thead', 'tbody', 'tfoot'], replacement: (content) => content });
}
