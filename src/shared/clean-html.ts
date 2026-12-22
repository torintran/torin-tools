import { safeLink } from '../tools/markdown-preview/markdown.ts';

const kept = new Set('A ABBR B BLOCKQUOTE BR CAPTION CITE CODE COL COLGROUP DD DEL DIV DL DT EM FIGCAPTION FIGURE H1 H2 H3 H4 H5 H6 HR I IMG INS KBD LI MARK OL P PRE Q S SECTION ARTICLE HEADER FOOTER MAIN SMALL SPAN STRONG SUB SUP TABLE TBODY TD TFOOT TH THEAD TR U UL'.split(' '));
const attributes: Record<string, readonly string[]> = { A: ['href'], IMG: ['src', 'alt', 'width', 'height'], TD: ['colspan', 'rowspan'], TH: ['colspan', 'rowspan', 'scope'], OL: ['start'], COL: ['span'] };
/**
 * HTML from someone else's document, cut down to a list of known tags and attributes: no scripts, styles,
 * forms or frames, and only pictures stored in the document itself, so nothing is loaded from elsewhere.
 */
export function cleanHtml(html: string): string {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  for (const element of [...body.querySelectorAll('*')]) {
    if (!kept.has(element.tagName)) {
      if (/^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|EMBED|NOSCRIPT|SVG|MATH|TITLE|TEXTAREA|SELECT)$/i.test(element.tagName)) element.remove();
      else element.replaceWith(...element.childNodes);
      continue;
    }
    for (const { name } of [...element.attributes]) if (!attributes[element.tagName]?.includes(name)) element.removeAttribute(name);
    if (element.tagName === 'A') { const href = element.getAttribute('href') ?? ''; if (safeLink(href)) { element.setAttribute('target', '_blank'); element.setAttribute('rel', 'noopener noreferrer'); } else element.removeAttribute('href'); }
    if (element.tagName === 'IMG' && !/^data:image\/(png|jpeg|gif|webp|bmp);/i.test(element.getAttribute('src') ?? '')) element.replaceWith(element.getAttribute('alt') ?? '');
  }
  return body.innerHTML;
}
