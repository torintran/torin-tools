import { InputError } from '../../shared/quick-tool/types.ts';

type Piece = { kind: 'open' | 'close' | 'empty' | 'text' | 'other'; name?: string; text: string; at: number };

function place(text: string, at: number) {
  const before = text.slice(0, at).split('\n');
  return { line: before.length, column: before.at(-1)!.length + 1 };
}
function fail(text: string, at: number, en: string, vi: string): never {
  const { line, column } = place(text, at);
  throw new InputError(`Line ${line}, column ${column}: ${en}`, `Dòng ${line}, cột ${column}: ${vi}`);
}
const nameStart = /[\p{L}_:]/u;

/**
 * Well-formedness check of XML 1.0 without a DTD: one root element, matching tags, quoted and unique
 * attributes, known entities. Written here because browsers' XML errors differ and Node has no parser.
 */
export function parseXml(source: string): Piece[] {
  const text = source.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const pieces: Piece[] = [], open: { name: string; at: number }[] = [];
  let at = 0, roots = 0;
  const entities = (value: string, start: number) => {
    for (const match of value.matchAll(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/g)) fail(text, start + match.index, 'write & as &amp;', 'viết & thành &amp;');
  };
  while (at < text.length) {
    if (text[at] !== '<') {
      const end = text.indexOf('<', at) < 0 ? text.length : text.indexOf('<', at), value = text.slice(at, end);
      if (!open.length && value.trim()) fail(text, at + value.search(/\S/), 'text outside the root element.', 'có chữ nằm ngoài phần tử gốc.');
      entities(value, at);
      pieces.push({ kind: 'text', text: value, at });
      at = end;
      continue;
    }
    const special = ([['<!--', '-->'], ['<![CDATA[', ']]>'], ['<?', '?>']] as const).find(([start]) => text.startsWith(start, at));
    if (special) {
      const end = text.indexOf(special[1], at + special[0].length);
      if (end < 0) fail(text, at, `${special[0]} is not closed.`, `${special[0]} chưa được đóng.`);
      if (special[0] === '<?' && /^<\?xml\s/i.test(text.slice(at)) && at !== 0) fail(text, at, 'the XML declaration must come first.', 'khai báo XML phải nằm ở đầu.');
      pieces.push({ kind: special[0] === '<![CDATA[' ? 'text' : 'other', text: text.slice(at, end + special[1].length), at });
      at = end + special[1].length;
      continue;
    }
    if (/^<!DOCTYPE/i.test(text.slice(at, at + 9))) {
      let depth = 0, end = at;
      for (; end < text.length; end++) { if (text[end] === '[') depth++; else if (text[end] === ']') depth--; else if (text[end] === '>' && depth === 0) break; }
      if (end === text.length) fail(text, at, 'DOCTYPE is not closed.', 'DOCTYPE chưa được đóng.');
      pieces.push({ kind: 'other', text: text.slice(at, end + 1), at });
      at = end + 1;
      continue;
    }
    const start = at, closing = text[at + 1] === '/';
    at += closing ? 2 : 1;
    if (!nameStart.test(text[at] ?? '')) fail(text, start, 'a tag name must follow <. Write a plain < as &lt;.', 'sau < phải là tên thẻ. Viết dấu < thường thành &lt;.');
    const name = /^[\p{L}\p{N}_:.\-\u00b7]+/u.exec(text.slice(at, at + 500))![0];
    at += name.length;
    const attributes = new Set<string>();
    for (;;) {
      const space = /^\s*/.exec(text.slice(at))![0].length;
      at += space;
      if (at >= text.length) fail(text, start, `tag <${name}> is not closed.`, `thẻ <${name}> chưa được đóng.`);
      if (text[at] === '>' || text.startsWith('/>', at)) break;
      const attribute = /^([\p{L}_:][\p{L}\p{N}_:.\-]*)\s*=\s*("[^"<]*"|'[^'<]*')/u.exec(text.slice(at));
      if (closing || !space || !attribute) fail(text, at, `attributes of <${name}> need the form name="value".`, `thuộc tính của <${name}> phải có dạng tên="giá trị".`);
      if (attributes.has(attribute[1])) fail(text, at, `attribute ${attribute[1]} is repeated.`, `thuộc tính ${attribute[1]} bị lặp.`);
      attributes.add(attribute[1]);
      entities(attribute[2], at + attribute[0].length - attribute[2].length);
      at += attribute[0].length;
    }
    const empty = text[at] === '/';
    at += empty ? 2 : 1;
    if (closing) {
      const last = open.pop();
      if (!last) fail(text, start, `</${name}> has no opening tag.`, `</${name}> không có thẻ mở.`);
      if (last.name !== name) fail(text, start, `</${name}> closes <${last.name}> from line ${place(text, last.at).line}.`, `</${name}> đóng thẻ <${last.name}> mở ở dòng ${place(text, last.at).line}.`);
    } else {
      if (!open.length && ++roots > 1) fail(text, start, 'only one root element is allowed.', 'chỉ được có một phần tử gốc.');
      if (!empty) open.push({ name, at: start });
    }
    pieces.push({ kind: closing ? 'close' : empty ? 'empty' : 'open', name, text: text.slice(start, at).replace(/\s+(?=\/?>$)/, ''), at: start });
  }
  if (open.length) fail(text, open.at(-1)!.at, `<${open.at(-1)!.name}> is not closed.`, `<${open.at(-1)!.name}> chưa được đóng.`);
  if (!roots) fail(text, 0, 'there is no element.', 'không có phần tử nào.');
  return pieces;
}

/** Text that is only white space between tags is layout; any other text is kept exactly. */
export const minifyXml = (text: string, comments: boolean) => parseXml(text).filter(({ kind, text: value }) => (kind !== 'text' || value.trim()) && (comments || !value.startsWith('<!--'))).map(({ text: value }) => value).join('');

export function formatXml(text: string, indent: string) {
  const pieces = parseXml(text).filter(({ kind, text: value }) => kind !== 'text' || value.trim());
  const lines: string[] = [];
  let depth = 0;
  for (let index = 0; index < pieces.length; index++) {
    const piece = pieces[index];
    if (piece.kind === 'close') { depth--; lines.push(indent.repeat(depth) + piece.text); continue; }
    if (piece.kind === 'open') {
      // An element with text in it stays on one line, so its text does not change.
      let end = index + 1, level = 1, mixed = false;
      for (; end < pieces.length && level > 0; end++) { if (pieces[end].kind === 'text' && level === 1) mixed = true; if (pieces[end].kind === 'open') level++; else if (pieces[end].kind === 'close') level--; }
      if (mixed || pieces[index + 1]?.kind === 'close') { lines.push(indent.repeat(depth) + pieces.slice(index, end).map(({ text: value }) => value).join('')); index = end - 1; continue; }
      lines.push(indent.repeat(depth) + piece.text);
      depth++;
      continue;
    }
    lines.push(indent.repeat(depth) + piece.text.trim());
  }
  return lines.join('\n');
}
