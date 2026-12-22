import { setting } from '../../shared/quick-tool/fields.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

const round = (value: number, digits = 4) => Number(value.toFixed(digits));
const ratios: NonNullable<Field['options']> = [['1.067', ['1.067 · Minor second', '1,067 · Quãng hai thứ']], ['1.125', ['1.125 · Major second', '1,125 · Quãng hai trưởng']], ['1.2', ['1.2 · Minor third', '1,2 · Quãng ba thứ']], ['1.25', ['1.25 · Major third', '1,25 · Quãng ba trưởng']], ['1.333', ['1.333 · Perfect fourth', '1,333 · Quãng bốn đúng']], ['1.5', ['1.5 · Perfect fifth', '1,5 · Quãng năm đúng']], ['1.618', ['1.618 · Golden ratio', '1,618 · Tỷ lệ vàng']]];
const names = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl'];
export const modes: readonly Mode[] = [
  { id: 'type-scale-generator', fields: [setting('base', ['Base size', 'Cỡ gốc'], '16', { min: 8, max: 64, unit: 'px' }), { id: 'ratio', kind: 'select', label: ['Ratio', 'Tỷ lệ'], options: ratios, initial: '1.25' }], run: (values) => {
    const sizes = names.map((_, index) => Number(values.base) * Number(values.ratio) ** (index - 2)), width = 640, lines = sizes.map((size) => Math.max(26, size * 1.25)), height = Math.ceil(lines.reduce((total, line) => total + line, 20));
    let y = 10;
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial, sans-serif" fill="#14242b"><rect width="100%" height="100%" fill="#fff"/>${sizes.map((size, index) => { y += lines[index]; return `<text x="8" y="${round(y - lines[index] * .25, 1)}" font-size="12" fill="#50645d">${round(size, 1)}</text><text x="64" y="${round(y - lines[index] * .25, 1)}" font-size="${round(size, 2)}">Good type is quiet</text>`; }).join('')}</svg>`;
    return { svg: { markup, name: 'type-scale', alt: ['Nine text sizes', 'Chín cỡ chữ'] }, text: `:root {\n${names.map((name, index) => `  --text-${name}: ${round(sizes[index] / 16)}rem; /* ${round(sizes[index], 2)}px */`).join('\n')}\n}` };
  } },
  { id: 'clamp-generator', fields: [setting('min', ['Smallest size', 'Cỡ nhỏ nhất'], '16', { min: 0, max: 1000, unit: 'px' }), setting('max', ['Largest size', 'Cỡ lớn nhất'], '24', { min: 0, max: 1000, unit: 'px' }), setting('from', ['At viewport', 'Khi khung nhìn rộng'], '360', { min: 1, max: 10000, unit: 'px' }), setting('to', ['Up to viewport', 'Đến khung nhìn rộng'], '1280', { min: 1, max: 10000, unit: 'px' }), { id: 'property', kind: 'select', label: ['Property', 'Thuộc tính'], options: ['font-size', 'padding', 'margin', 'gap', 'width'].map((name) => [name, name]) }], run: (values) => {
    const [min, max, from, to] = ['min', 'max', 'from', 'to'].map((id) => Number(values[id]));
    if (to <= from) throw new InputError('The second viewport must be wider than the first.', 'Khung nhìn thứ hai phải rộng hơn khung thứ nhất.');
    const slope = (max - min) / (to - from), start = min - slope * from, [low, high] = [Math.min(min, max), Math.max(min, max)], css = `clamp(${round(low / 16)}rem, ${round(start / 16)}rem ${slope < 0 ? '-' : '+'} ${round(Math.abs(slope) * 100)}vw, ${round(high / 16)}rem)`;
    return { rows: [['CSS', css], ...[from, (from + to) / 2, to].map((width) => [`${width}px`, round(start + slope * width, 2) + 'px'] as const)], text: `${values.property}: ${css};`, note: values.property === 'font-size' && max > min * 2.5 ? ['If the largest text is over 2.5 times the smallest, zooming may not reach 200% (WCAG 1.4.4).', 'Nếu cỡ lớn nhất gấp hơn 2,5 lần cỡ nhỏ nhất, phóng to có thể không đạt 200% (WCAG 1.4.4).'] : undefined };
  } },
  { id: 'spacing-scale-generator', fields: [setting('base', ['Base unit', 'Đơn vị gốc'], '4', { min: 1, max: 32, unit: 'px' }), { id: 'steps', kind: 'text', label: ['Multiples', 'Bội số'], initial: '0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24' }], run: (values) => {
    const steps = values.steps.split(/[,\s]+/).filter(Boolean).map(Number);
    if (!steps.length || steps.length > 40 || steps.some((step) => !(step >= 0 && step <= 1000))) throw new InputError('Enter up to 40 numbers, separated by commas.', 'Nhập tối đa 40 số, cách nhau bằng dấu phẩy.');
    return { text: `:root {\n${steps.map((step) => `  --space-${String(step).replace('.', '_')}: ${round(step * Number(values.base) / 16)}rem;`).join('\n')}\n}`, table: { head: [['Step', 'Bậc'], 'px', 'rem'], rows: steps.map((step) => [String(step), String(round(step * Number(values.base))), String(round(step * Number(values.base) / 16))]) } };
  } },
  { id: 'grid-calculator', fields: [setting('width', ['Container width', 'Chiều rộng khung'], '1200', { min: 1, max: 100000, unit: 'px' }), setting('columns', ['Columns', 'Số cột'], '12', { min: 1, max: 48 }), setting('gap', ['Gap', 'Khoảng cách'], '24', { min: 0, max: 1000, unit: 'px' }), setting('margin', ['Side margin', 'Lề hai bên'], '0', { min: 0, max: 10000, unit: 'px' })], run: (values, { num }) => {
    const columns = Math.floor(Number(values.columns)), gap = Number(values.gap), column = (Number(values.width) - 2 * Number(values.margin) - gap * (columns - 1)) / columns;
    if (column <= 0) throw new InputError('The gaps and margins do not leave room for columns.', 'Khoảng cách và lề không còn chỗ cho cột.');
    return { rows: [[['Column width', 'Chiều rộng cột'], num(column, 3) + ' px'], [['Content width', 'Chiều rộng nội dung'], num(Number(values.width) - 2 * Number(values.margin)) + ' px']], text: `display: grid;\ngrid-template-columns: repeat(${columns}, minmax(0, 1fr));\ngap: ${gap}px;\nmax-width: ${values.width}px;\npadding-inline: ${values.margin}px;`, table: { head: [['Columns', 'Số cột'], ['Width', 'Chiều rộng']], rows: Array.from({ length: columns }, (_, index) => [String(index + 1), num((index + 1) * column + index * gap, 3) + ' px']) } };
  } },
  { id: 'golden-ratio-calculator', fields: [setting('value', ['Length', 'Độ dài'], '1000', { min: 0, max: 1e12 }), { id: 'part', kind: 'select', label: ['This is', 'Đây là'], options: [['whole', ['The whole', 'Toàn bộ']], ['long', ['The longer part', 'Phần dài']], ['short', ['The shorter part', 'Phần ngắn']]] }], run: (values, { num }) => {
    const phi = (1 + Math.sqrt(5)) / 2, value = Number(values.value), long = values.part === 'whole' ? value / phi : values.part === 'long' ? value : value * phi;
    return { rows: [[['Longer part', 'Phần dài'], num(long, 4)], [['Shorter part', 'Phần ngắn'], num(long / phi, 4)], [['Whole', 'Toàn bộ'], num(long * phi, 4)], [['Ratio', 'Tỷ lệ'], '1.618034']] };
  } },
];
