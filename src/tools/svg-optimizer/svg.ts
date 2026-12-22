import { InputError } from '../../shared/quick-tool/types.ts';
import { parseXml } from '../html-formatter/xml.ts';

const editorNames = /^(?:sodipodi|inkscape|sketch|figma|serif|i|x|graph|vectornator):/i;
const attributePattern = /\s+([^\s=]+)\s*=\s*("[^"]*"|'[^']*')/g;

/**
 * Rounds long decimals without touching what stands before the dot. Path data may glue arc flags to a
 * number ("01.55555"), so the digits before the dot are never read as one number; a fraction that would
 * round up to 1 stays as it is.
 */
export function roundNumbers(text: string, digits: number) {
  return text.replace(/\.(\d+)(?![\d]*[eE])/g, (match, fraction: string, at: number) => {
    if (fraction.length <= digits) return match;
    const rounded = Math.round(Number('0.' + fraction) * 10 ** digits);
    if (rounded === 10 ** digits) return match;
    const short = String(rounded).padStart(digits, '0').replace(/0+$/, '');
    // "1.0004.5" must not become "1.5": the zero keeps the two numbers apart.
    return short ? '.' + short : text[at + match.length] === '.' || !/\d/.test(text[at - 1] ?? '') ? '.0' : '';
  });
}

export function optimizeSvg(source: string, digits: number, keepTitle: boolean) {
  let skip = 0;
  const used = [...source.matchAll(/url\(\s*["']?#([^)"']+)|href\s*=\s*["']#([^"']+)|(?:aria-labelledby|aria-describedby)\s*=\s*["']([^"']+)|\b(?:begin|end)\s*=\s*["']([^"']+)/g)].flatMap((match) => (match[1] ?? match[2] ?? match[3] ?? match[4]).split(/[\s;.]+/));
  const keepIds = /<style/i.test(source);
  const pieces = parseXml(source).map((piece) => {
    const name = piece.name ?? '', dropped = editorNames.test(name) || name === 'metadata' || (!keepTitle && (name === 'title' || name === 'desc'));
    if (skip) { if (piece.kind === 'open') skip++; else if (piece.kind === 'close') skip--; return ''; }
    if (dropped) { if (piece.kind === 'open') skip = 1; return ''; }
    if (piece.kind === 'other') return '';
    if (piece.kind === 'text') return piece.text.trim() ? piece.text : '';
    if (piece.kind === 'close') return piece.text;
    const attributes = [...piece.text.matchAll(attributePattern)].flatMap(([, key, quoted]) => {
      let value = quoted.slice(1, -1).trim();
      if (editorNames.test(key) || /^xmlns:(?!xlink$)/.test(key) || key === 'xml:space' || (key === 'xmlns:xlink' && !/xlink:href/.test(source)) || key === 'data-name' || (key === 'version' && name === 'svg') || (name === 'svg' && key === 'enable-background')) return [];
      if (key === 'id' && !keepIds && !used.includes(value)) return [];
      if ((key === 'x' || key === 'y') && name === 'svg' && /^0(?:px)?$/.test(value)) return [];
      if (/^(?:d|points|transform|viewBox|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|stroke-width|opacity|offset)$/.test(key)) value = roundNumbers(value.replace(/\s+/g, ' '), digits);
      if (key === 'd') value = value.replace(/\s*([a-zA-Z])\s*/g, '$1').replace(/[ ,]+-/g, '-').replace(/ ?, ?/g, ',');
      return [` ${key}="${value.replace(/"/g, '&quot;')}"`];
    });
    return `<${name}${attributes.join('')}${piece.kind === 'empty' ? '/' : ''}>`;
  });
  return pieces.join('').replace(/<(g|defs)>\s*<\/\1>/g, '').replace(/<([\w:]+)((?:\s[^<>]*)?)><\/\1>/g, '<$1$2/>');
}

export function readSvg(source: string) {
  const pieces = parseXml(source), root = pieces.find(({ kind }) => kind === 'open' || kind === 'empty')!;
  if (root.name !== 'svg') throw new InputError('This is not an SVG: the first element must be <svg>.', 'Đây không phải SVG: phần tử đầu phải là <svg>.');
  const attribute = (name: string) => [...root.text.matchAll(attributePattern)].find(([, key]) => key === name)?.[2].slice(1, -1);
  const box = attribute('viewBox')?.trim().split(/[\s,]+/).map(Number), size = (value?: string) => value && /^[\d.]+(?:px)?$/.test(value.trim()) ? parseFloat(value) : undefined;
  const width = size(attribute('width')) ?? box?.[2] ?? 300, height = size(attribute('height')) ?? box?.[3] ?? 150;
  return { pieces, width, height, viewBox: attribute('viewBox'), hasNamespace: attribute('xmlns') === 'http://www.w3.org/2000/svg' };
}
/** The same drawing with an explicit size and namespace, so it can stand alone in an <img>. */
export function sizeSvg(source: string, width: number) {
  const svg = readSvg(source), height = Math.max(1, Math.round(width * svg.height / svg.width));
  return source.slice(source.search(/<svg[\s>]/)).replace(/^<svg([^>]*)>/, (_match, rest: string) => {
    const empty = rest.endsWith('/'), clean = (empty ? rest.slice(0, -1) : rest).replace(/\s(?:width|height|xmlns)\s*=\s*(?:"[^"]*"|'[^']*')/g, '');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"${svg.viewBox ? '' : ` viewBox="0 0 ${svg.width} ${svg.height}"`}${clean}${empty ? '/' : ''}>`;
  });
}

const special: Record<string, string> = { class: 'className', for: 'htmlFor', 'xlink:href': 'xlinkHref', 'xml:space': 'xmlSpace', 'xmlns:xlink': 'xmlnsXlink' };
export function toJsx(source: string, name: string, typescript: boolean) {
  const body = parseXml(source).filter(({ kind, text }) => kind !== 'other' && (kind !== 'text' || text.trim())).map((piece) => {
    if (piece.kind === 'text') return /[{}]/.test(piece.text) || piece.text.startsWith('<![CDATA[') ? `{${JSON.stringify(piece.text.replace(/^<!\[CDATA\[|\]\]>$/g, ''))}}` : piece.text;
    if (piece.kind === 'close') return piece.text;
    const attributes = [...piece.text.matchAll(attributePattern)].filter(([, key]) => !editorNames.test(key)).map(([, key, quoted]) => {
      if (key === 'style') return ` style={{ ${quoted.slice(1, -1).split(';').filter((rule) => rule.includes(':')).map((rule) => { const at = rule.indexOf(':'), property = rule.slice(0, at).trim(); return `${property.startsWith('--') ? `'${property}'` : property.replace(/-(\w)/g, (_all, letter: string) => letter.toUpperCase())}: ${JSON.stringify(rule.slice(at + 1).trim())}`; }).join(', ')} }}`;
      return ` ${special[key] ?? (/^(?:data|aria)-/.test(key) ? key : key.replace(/[-:](\w)/g, (_all, letter: string) => letter.toUpperCase()))}=${quoted}`;
    });
    return `<${piece.name}${attributes.join('')}${piece.name === 'svg' ? ' {...props}' : ''}${piece.kind === 'empty' ? ' /' : ''}>`;
  });
  const indent: string[] = [];
  let depth = 2;
  for (const line of body) { if (line.startsWith('</')) depth--; indent.push('  '.repeat(depth) + line); if (/^<[^/]/.test(line) && !line.endsWith('/>')) depth++; }
  return `${typescript ? "import type { SVGProps } from 'react';\n\n" : ''}export function ${name}(props${typescript ? ': SVGProps<SVGSVGElement>' : ''}) {\n  return (\n${indent.join('\n')}\n  );\n}\n`;
}
