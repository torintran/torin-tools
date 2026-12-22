import beautify from 'js-beautify';
import { parseDocument } from 'yaml';
import { InputError, type Context, type Field, type Mode, type Values } from '../../shared/quick-tool/types.ts';
import { minifyCss, minifyHtml } from './minify.ts';
import { formatXml, minifyXml, parseXml } from './xml.ts';

const input = (id: string, label: string, example: string): Field => ({ id, kind: 'area', label, placeholder: [`Paste ${label}…`, `Dán ${label}…`], example });
const html = input('html', 'HTML', '<!doctype html><html><head><title>Hi</title><!-- draft --></head><body><div class="card"><h1>Hello</h1><p>Read the <a href="/guide">guide</a> first.</p></div></body></html>');
const css = input('css', 'CSS', '/* Card */\n.card{color:#103d35;padding:12px 16px}\n.card > a:hover,.card a:focus{color:red;}\n@media (max-width:600px){.card{padding:8px}}');
const xml = input('xml', 'XML', '<?xml version="1.0"?><order id="7"><item sku="A1">Tea &amp; milk</item><item sku="B2"/></order>');
const indent: Field = { id: 'indent', kind: 'select', label: ['Indent', 'Thụt lề'], options: [['2', ['2 spaces', '2 dấu cách']], ['4', ['4 spaces', '4 dấu cách']], ['tab', 'Tab']] };
const options = (values: Values) => values.indent === 'tab' ? { indent_with_tabs: true, end_with_newline: false } : { indent_size: Number(values.indent), end_with_newline: false };
const space = (values: Values) => values.indent === 'tab' ? '\t' : ' '.repeat(Number(values.indent));
const smaller = (before: string, text: string, { num }: Context) => {
  const [a, b] = [before, text].map((item) => new TextEncoder().encode(item).length), saved = num((1 - b / a) * 100, 1);
  return { text, note: [`${num(a)} → ${num(b)} bytes (${saved}% smaller).`, `${num(a)} → ${num(b)} byte (nhỏ hơn ${saved}%).`] as const };
};
export const modes: readonly Mode[] = [
  { id: 'html-formatter', fields: [html, indent], run: (values) => ({ text: beautify.html(values.html, { ...options(values), wrap_line_length: 120, preserve_newlines: true, max_preserve_newlines: 1 }) }) },
  { id: 'html-minifier', fields: [html], run: (values, context) => smaller(values.html, minifyHtml(values.html), context) },
  { id: 'css-formatter', fields: [css, indent], run: (values) => ({ text: beautify.css(values.css, { ...options(values), newline_between_rules: true }) }) },
  { id: 'css-minifier', fields: [css], run: (values, context) => smaller(values.css, minifyCss(values.css), context) },
  { id: 'javascript-formatter', fields: [input('js', 'JavaScript', 'const total=items.filter(i=>i.active).reduce((sum,i)=>{return sum+i.price},0);if(total>100){console.log("Free shipping")}'), indent], run: (values) => ({ text: beautify.js(values.js, { ...options(values), space_in_empty_paren: false, brace_style: 'collapse' }) }) },
  { id: 'xml-formatter', fields: [xml, indent], run: (values) => ({ text: formatXml(values.xml, space(values)) }) },
  { id: 'xml-minifier', fields: [xml, { id: 'comments', kind: 'check', label: ['Keep comments', 'Giữ chú thích'] }], run: (values, context) => smaller(values.xml, minifyXml(values.xml, values.comments === '1'), context) },
  { id: 'xml-validator', textless: true, fields: [xml], run: (values, { num, t }) => {
    const pieces = parseXml(values.xml), elements = pieces.filter(({ kind }) => kind === 'open' || kind === 'empty');
    return { rows: [[['Result', 'Kết quả'], t(['Well-formed XML', 'XML đúng cú pháp'])], [['Root element', 'Phần tử gốc'], elements[0].name!], [['Elements', 'Số phần tử'], num(elements.length)]], note: ['Checks the syntax, not a schema or DTD.', 'Kiểm tra cú pháp, không kiểm tra theo schema hay DTD.'] };
  } },
  { id: 'yaml-formatter', fields: [input('yaml', 'YAML', 'server:   {port: 8080, hosts: [a.example.com,   b.example.com]}\n# keep me\ndebug:   true'), { ...indent, options: indent.options!.slice(0, 2) }, { id: 'sort', kind: 'check', label: ['Sort keys', 'Sắp xếp khóa'] }], run: (values) => {
    const document = parseDocument(values.yaml, { sortMapEntries: values.sort === '1' });
    if (document.errors.length) { const message = document.errors[0].message.split('\n')[0].replace(/:$/, ''); throw new InputError(message, 'YAML lỗi: ' + message); }
    return { text: document.toString({ indent: Number(values.indent), lineWidth: 0, flowCollectionPadding: true }).trimEnd(), note: ['Comments are kept.', 'Chú thích được giữ lại.'] };
  } },
];
