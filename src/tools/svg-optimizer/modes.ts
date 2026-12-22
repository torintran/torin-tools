import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { optimizeSvg, readSvg, sizeSvg, toJsx } from './svg.ts';

const sample = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Exported from an editor -->\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" version="1.1" width="96" height="96" viewBox="0 0 96 96">\n  <metadata>draft 3</metadata>\n  <g id="layer1" inkscape:label="Leaf">\n    <path id="leaf" fill="#3f8f78" d="M 48.000000 8.123456 C 76.500001 24.000000 84.250000 56.000000 48.000000 88.000000 C 11.750000 56.000000 19.500000 24.000000 48.000000 8.123456 Z" />\n    <path stroke="#fff" stroke-width="3" d="M 48.000000 30.000000 L 48.000000 88.000000" />\n  </g>\n</svg>';
const input: Field = { id: 'svg', kind: 'area', label: 'SVG', placeholder: ['Paste SVG code…', 'Dán mã SVG…'], example: sample };
const bytes = (text: string) => new TextEncoder().encode(text).length;
const picture = (source: string, width?: number) => ({ markup: sizeSvg(source, width ?? Math.max(1, Math.min(2000, Math.round(readSvg(source).width)))), name: 'image', alt: ['Preview of the SVG', 'Xem trước SVG'] as const });

export const modes: readonly Mode[] = [
  { id: 'svg-optimizer', fields: [input, { id: 'digits', kind: 'select', label: ['Decimals', 'Số lẻ'], options: [['3', '3'], ['2', '2'], ['1', '1'], ['4', '4'], ['5', '5']] }, { id: 'title', kind: 'check', label: ['Keep title and description', 'Giữ tiêu đề và mô tả'], initial: '1' }], run: (values, { num }) => {
    readSvg(values.svg);
    const text = optimizeSvg(values.svg, Number(values.digits), values.title === '1'), [before, after] = [bytes(values.svg), bytes(text)];
    return { text, svg: picture(text), file: { name: 'image.svg', type: 'image/svg+xml' }, note: [`${num(before)} → ${num(after)} bytes (${num((1 - after / before) * 100, 1)}% smaller). Compare the preview with your original.`, `${num(before)} → ${num(after)} byte (giảm ${num((1 - after / before) * 100, 1)}%). Hãy so bản xem trước với bản gốc.`] };
  } },
  { id: 'svg-to-png', textless: true, fields: [input, { id: 'width', kind: 'number', label: ['Width', 'Chiều rộng'], initial: '512', min: 1, max: 4096, unit: 'px' }], run: (values) => {
    const width = Math.round(Number(values.width)), markup = sizeSvg(values.svg, width), height = Number(/ height="(\d+)"/.exec(markup)![1]);
    if (height > 4096) throw new InputError('The picture would be taller than 4096 px. Choose a smaller width.', 'Ảnh sẽ cao hơn 4096 px. Hãy chọn chiều rộng nhỏ hơn.');
    return { svg: { ...picture(values.svg, width), pngScale: 1 }, rows: [[['PNG size', 'Cỡ PNG'], `${width} × ${height} px`]], note: ['The background stays transparent. Fonts and pictures the SVG links to are not loaded.', 'Nền vẫn trong suốt. Font và ảnh mà SVG liên kết tới không được tải.'] };
  } },
  { id: 'svg-inspector', textless: true, fields: [input], run: (values, { num, t }) => {
    const { pieces, width, height, viewBox, hasNamespace } = readSvg(values.svg), counts = new Map<string, number>(), text = values.svg;
    for (const { kind, name } of pieces) if (kind === 'open' || kind === 'empty') counts.set(name!, (counts.get(name!) ?? 0) + 1);
    const colors = [...new Set([...text.matchAll(/(?:fill|stroke|stop-color|flood-color|color)\s*[=:]\s*["']?\s*(#[\da-f]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\)|[a-z]+)/gi)].map(([, color]) => color.toLowerCase()))].filter((color) => !['none', 'inherit', 'url', 'transparent'].includes(color));
    const risks = [/<script/i.test(text) && t(['script', 'script']), /\son\w+\s*=/i.test(text) && t(['event handlers', 'sự kiện on…']), /<foreignObject/i.test(text) && 'foreignObject', /href\s*=\s*["'](?!#|data:)/i.test(text) && t(['outside links', 'liên kết ngoài'])].filter(Boolean);
    return { svg: picture(values.svg), rows: [[['Size', 'Kích thước'], `${num(width)} × ${num(height)}`], ['viewBox', viewBox ?? '–'], [['File size', 'Dung lượng'], num(bytes(text)) + ' B'], [['Elements', 'Số phần tử'], num([...counts.values()].reduce((a, b) => a + b, 0))], [['Colors', 'Màu'], colors.join(', ') || '–'], [['Can run code or load files', 'Có thể chạy mã hoặc tải tệp'], risks.length ? risks.join(', ') : t(['Nothing found', 'Không thấy'])], ['xmlns', t(hasNamespace ? ['Present', 'Có'] : ['Missing: needed in a file of its own', 'Thiếu: cần có khi lưu thành tệp riêng'])]], table: { head: [['Element', 'Phần tử'], ['Count', 'Số lượng']], rows: [...counts].sort((a, b) => b[1] - a[1]).map(([name, count]) => [name, num(count)]) } };
  } },
  { id: 'svg-to-data-uri', fields: [input, { id: 'form', kind: 'select', label: ['Write as', 'Dạng'], options: [['css', 'CSS background-image'], ['uri', 'Data URI'], ['base64', 'Base64']] }], run: (values, { num }) => {
    const markup = sizeSvg(optimizeSvg(values.svg, 5, true), Math.max(1, Math.round(readSvg(values.svg).width)));
    const uri = values.form === 'base64' ? 'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(markup), (byte) => String.fromCharCode(byte)).join('')) : 'data:image/svg+xml,' + markup.replace(/"/g, "'").replace(/\s+/g, ' ').replace(/[%#<>{}|\\^`]|[^\x20-\x7e]/gu, encodeURIComponent);
    return { text: values.form === 'css' ? `background-image: url("${uri}");` : uri, svg: picture(values.svg), note: [`${num(uri.length)} characters.`, `${num(uri.length)} ký tự.`] };
  } },
  { id: 'svg-to-jsx', fields: [input, { id: 'name', kind: 'text', label: ['Component name', 'Tên component'], initial: 'Icon' }, { id: 'ts', kind: 'check', label: 'TypeScript', initial: '1' }], run: (values) => {
    if (!/^[A-Z][A-Za-z\d_$]*$/.test(values.name.trim())) throw new InputError('A component name starts with a capital letter and has no spaces.', 'Tên component bắt đầu bằng chữ hoa và không có khoảng trắng.');
    readSvg(values.svg);
    return { text: toJsx(optimizeSvg(values.svg, 5, true), values.name.trim(), values.ts === '1') };
  } },
];
