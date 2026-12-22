import { Marked, Renderer, type Token, type Tokens } from 'marked';

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
/** Links a preview may keep. Everything else, such as `javascript:`, becomes plain text. */
export const safeLink = (href: string) => /^(https?:\/\/|mailto:|#)/i.test(href.trim());

/**
 * GitHub-flavoured Markdown for the preview. Raw HTML is shown as text, unsafe links lose their target,
 * and images become a link: the page never loads anything the document points to.
 */
const previewRenderer = new Renderer();
previewRenderer.html = ({ text }) => escapeHtml(text);
previewRenderer.link = function ({ href, tokens }) {
  const label = this.parser.parseInline(tokens);
  return safeLink(href) ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
};
previewRenderer.image = ({ href, text }) => safeLink(href) ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">🖼 ${escapeHtml(text || href)}</a>` : escapeHtml(text);
previewRenderer.checkbox = ({ checked }) => checked ? '☑ ' : '☐ ';
const previewer = new Marked({ gfm: true, async: false, renderer: previewRenderer });
const plain = new Marked({ gfm: true, async: false });

export const renderPreview = (text: string) => previewer.parse(text) as string;
export const toHtml = (text: string) => (plain.parse(text) as string).trim();

export function walk(text: string, visit: (token: Token) => void) {
  plain.walkTokens(plain.lexer(text), (token) => { visit(token); });
}
const textOf = (tokens: readonly Token[] | undefined): string => (tokens ?? []).map((token) => 'tokens' in token && token.tokens ? textOf(token.tokens) : 'text' in token ? String(token.text) : '').join('');

/** GitHub's heading anchors: lower case, punctuation dropped, spaces to hyphens, repeats numbered. */
export function headings(text: string) {
  const used = new Map<string, number>(), found: { depth: number; title: string; anchor: string }[] = [];
  walk(text, (token) => {
    if (token.type !== 'heading') return;
    const heading = token as Tokens.Heading, title = textOf(heading.tokens).trim();
    const base = title.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replaceAll(' ', '-');
    const repeat = used.get(base) ?? 0;
    used.set(base, repeat + 1);
    found.push({ depth: heading.depth, title, anchor: repeat ? `${base}-${repeat}` : base });
  });
  return found;
}

/** Tidies spacing without touching code blocks or the meaning of a line. */
export function formatMarkdown(text: string, bullet: string) {
  let fence = '';
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((line) => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && !fence) { fence = mark; return { line, code: true }; }
    if (mark && fence && mark[0] === fence[0] && mark.length >= fence.length) { fence = ''; return { line, code: true }; }
    if (fence || /^( {4}|\t)/.test(line)) return { line, code: true };
    // Two trailing spaces are a line break in Markdown; other trailing space means nothing.
    let next = line.replace(/[ \t]+$/, (spaces) => spaces.length >= 2 && line.trim() ? '  ' : '');
    next = next.replace(/^(#{1,6})[ \t]+(.*?)[ \t]*#*$/, '$1 $2');
    if (!/^\s*([-*_])(\s*\1){2,}\s*$/.test(next)) next = next.replace(/^(\s*)[-*+][ \t]+/, `$1${bullet} `);
    return { line: next, code: false };
  });
  const result: string[] = [];
  lines.forEach(({ line, code }, index) => {
    const heading = !code && /^#{1,6} /.test(line), before = result.at(-1);
    if (!code && !line && before === '') return;
    if (heading && before) result.push('');
    result.push(line);
    if (heading && lines[index + 1]?.line) result.push('');
  });
  return result.join('\n').trim() + '\n';
}
