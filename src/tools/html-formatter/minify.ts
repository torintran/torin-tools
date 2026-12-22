/** Splits CSS into strings, comments and the rest, so text inside quotes or url() is never changed. */
const cssTokens = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\(\s*[^"')\s][^)]*\)|[^"'/u]+|[\s\S]/gi;
export function minifyCss(source: string) {
  const kept: string[] = [];
  const hold = (text: string) => `\u0001${kept.push(text) - 1}\u0002`;
  let text = '';
  for (const [token] of source.replace(/[\u0001\u0002]/g, '').matchAll(cssTokens)) {
    if (token.startsWith('/*')) text += token.startsWith('/*!') ? hold(token) : ' ';
    else text += /^["']/.test(token) || /^url\(/i.test(token) ? hold(token) : token;
  }
  text = text.replace(/\s+/g, ' ').replace(/ ?([{};,]) ?/g, '$1')
    // “a :hover” and “a:hover” differ, so space before a colon goes only inside declarations.
    .replace(/([{;][\w-]+) ?: ?/g, '$1:').replace(/;+}/g, '}').replace(/;{2,}/g, ';')
    .replace(/ ?> ?(?=[^{}]*\{)/g, '>').replace(/ ?!important/gi, '!important').trim();
  return text.replace(/\u0001(\d+)\u0002/g, (_, index: string) => kept[Number(index)]);
}

/** Conservative: comments go and white space shrinks to one space, so inline text keeps its gaps. */
export function minifyHtml(source: string) {
  const parts = source.split(/(<(pre|textarea|script|style)\b[\s\S]*?<\/\2\s*>)/gi);
  let result = '';
  for (let index = 0; index < parts.length; index += 3) {
    result += parts[index].replace(/<!--(?!\[if|<!)[\s\S]*?-->/g, '').replace(/\s+/g, ' ')
      .replace(/ ?(<\/?(?:html|head|body|meta|link|title|base|div|p|ul|ol|li|dl|dt|dd|table|thead|tbody|tfoot|tr|td|th|caption|section|article|header|footer|nav|main|aside|h[1-6]|form|fieldset|figure|figcaption|blockquote|hr|br|!doctype)\b[^>]*>) ?/gi, '$1');
    const block = parts[index + 1];
    if (block) result += /^<style/i.test(block) ? block.replace(/^(<style[^>]*>)([\s\S]*)(<\/style\s*>)$/i, (_, start: string, css: string, end: string) => start + minifyCss(css) + end) : block;
  }
  return result.trim();
}
