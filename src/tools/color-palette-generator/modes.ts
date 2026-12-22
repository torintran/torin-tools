import { InputError, type Field, type L, type Mode, type Output } from '../../shared/quick-tool/types.ts';
import { contrastRatio } from '../color-converter/color.ts';
import { fromPolar, polar, readColor, simulate, toHex, type Deficiency } from './palette.ts';

const color = (id: string, label: L, initial: string): Field => ({ id, kind: 'color', label, initial });
const names: readonly (readonly [Deficiency, L])[] = [['protanopia', ['Protanopia (no red)', 'Mù màu đỏ (protanopia)']], ['deuteranopia', ['Deuteranopia (no green)', 'Mù màu lục (deuteranopia)']], ['tritanopia', ['Tritanopia (no blue)', 'Mù màu lam (tritanopia)']], ['achromatopsia', ['Achromatopsia (no color)', 'Mù màu hoàn toàn']]];
const ink = (hex: string) => contrastRatio(readColor(hex), { r: 1, g: 1, b: 1 }) >= 4.5 ? '#ffffff' : '#000000';
/** Rows of swatches with their codes written on them. */
export function swatches(rows: readonly (readonly string[])[], labels: readonly string[] = []) {
  const width = 640, height = 84, gap = labels.length ? 24 : 0, total = rows.length * (height + gap);
  const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${total}" viewBox="0 0 ${width} ${total}" font-family="Arial, sans-serif" font-size="13" text-anchor="middle"><rect width="100%" height="100%" fill="#fff"/>` + rows.map((row, y) => (labels[y] ? `<text x="0" y="${y * (height + gap) + 17}" text-anchor="start" fill="#14242b">${escape(labels[y])}</text>` : '') + row.map((hex, x) => { const size = width / row.length; return `<rect x="${x * size}" y="${y * (height + gap) + gap}" width="${size + .5}" height="${height}" fill="${hex}"/>` + (size >= 56 ? `<text x="${(x + .5) * size}" y="${y * (height + gap) + gap + height / 2 + 5}" fill="${ink(hex)}">${hex}</text>` : ''); }).join('')).join('') + '</svg>';
}
const palette = (colors: readonly string[], prefix: string, steps: readonly (string | number)[]): Output => ({
  svg: { markup: swatches([colors]), name: 'palette', alt: [`Palette: ${colors.join(', ')}`, `Bảng màu: ${colors.join(', ')}`] },
  text: `:root {\n${colors.map((hex, index) => `  --${prefix}-${steps[index]}: ${hex};`).join('\n')}\n}`,
  rows: colors.map((hex, index) => [String(steps[index]), hex]),
});

export const modes: readonly Mode[] = [
  { id: 'color-palette-generator', fields: [color('base', ['Base color', 'Màu gốc'], '#3f8f78'), { id: 'scheme', kind: 'select', label: ['Harmony', 'Cách phối'], options: [['analogous', ['Analogous', 'Tương đồng']], ['complementary', ['Complementary', 'Bổ túc']], ['split', ['Split complementary', 'Bổ túc xen kẽ']], ['triadic', ['Triadic', 'Bộ ba']], ['tetradic', ['Four colors', 'Bộ bốn']], ['mono', ['One hue', 'Đơn sắc']]] }],
    run: (values) => {
      const base = readColor(values.base), { L, C, h } = polar(base), turns: Record<string, number[]> = { analogous: [-60, -30, 0, 30, 60], complementary: [0, 180], split: [0, 150, 210], triadic: [0, 120, 240], tetradic: [0, 90, 180, 270] };
      const colors = values.scheme === 'mono' ? [.9, .74, .58, .42, .26].map((light) => toHex(fromPolar(light, C, h))) : turns[values.scheme].flatMap((turn) => { const angle = h + turn * Math.PI / 180, main = turn ? toHex(fromPolar(L, C, angle)) : toHex(base); return turns[values.scheme].length > 3 ? [main] : [main, toHex(fromPolar(Math.min(.94, L + .22), C * .6, angle))]; });
      return { ...palette(colors, 'color', colors.map((_, index) => index + 1)), note: ['Hues turn in OKLCH, so the colors look equally bright.', 'Sắc độ xoay trong OKLCH nên các màu trông sáng đều nhau.'] };
    } },
  { id: 'contrast-checker', fields: [color('text', ['Text color', 'Màu chữ'], '#50645d'), color('background', ['Background', 'Màu nền'], '#f7f3ea')], run: (values, { t }) => {
    const text = readColor(values.text), background = readColor(values.background), ratio = contrastRatio(text, background), result = (needed: number) => t(ratio >= needed ? ['Pass', 'Đạt'] : ['Fail', 'Không đạt']);
    let fix: string | undefined;
    if (ratio < 4.5) { const { L, C, h } = polar(text), steps = Array.from({ length: 100 }, (_, index) => (index + 1) / 100), candidates = steps.flatMap((step) => [L - step, L + step]).filter((light) => light >= 0 && light <= 1); fix = candidates.map((light) => fromPolar(light, C, h)).map((item) => readColor(toHex(item))).filter((item) => contrastRatio(item, background) >= 4.5).map(toHex)[0]; }
    return { rows: [[['Contrast ratio', 'Tỷ lệ tương phản'], (Math.floor(ratio * 100) / 100).toFixed(2) + ':1'], [['AA text', 'AA, chữ thường'], result(4.5)], [['AA large text', 'AA, chữ lớn'], result(3)], [['AAA text', 'AAA, chữ thường'], result(7)], [['AAA large text', 'AAA, chữ lớn'], result(4.5)], [['Icons and borders', 'Biểu tượng và viền'], result(3)], ...(fix ? [[['Closest text color that passes AA', 'Màu chữ gần nhất đạt AA'], fix] as const] : [])],
      preview: { css: `width:100%;min-height:0;font-size:20px;text-align:center;color:${toHex(text)}`, text: t(['The quick brown fox reads this line.', 'Dòng chữ mẫu để xem có dễ đọc không.']), backdrop: toHex(background) }, note: ['WCAG 2.2. Large text is 24 px, or 18.66 px bold.', 'Theo WCAG 2.2. Chữ lớn là từ 24 px, hoặc 18,66 px in đậm.'] };
  } },
  { id: 'tint-shade-generator', fields: [color('base', ['Base color', 'Màu gốc'], '#3f8f78'), { id: 'name', kind: 'text', label: ['Name', 'Tên'], initial: 'brand' }], run: (values) => {
    const { C, h } = polar(readColor(values.base)), steps = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950], lights = [.975, .945, .89, .82, .73, .64, .55, .465, .385, .305, .23];
    // Very light and dark steps carry less colour, as they do in nature and in common design systems.
    const colors = steps.map((_, index) => toHex(fromPolar(lights[index], C * Math.min(1, lights[index] > .6 ? ((1 - lights[index]) / .36) ** .8 : (lights[index] / .465) ** .7), h)));
    return palette(colors, values.name.trim().toLowerCase().replace(/[^a-z\d_-]+/g, '-') || 'color', steps);
  } },
  { id: 'color-blindness-simulator', fields: [{ id: 'colors', kind: 'text', label: ['Colors', 'Các màu'], hint: ['Separated by commas or spaces, up to 10', 'Cách nhau bằng dấu phẩy hoặc dấu cách, tối đa 10'], initial: '#d1495b, #66a182, #edae49, #00798c' }], run: (values, { t }) => {
    const colors = values.colors.split(/[,\s]+(?![^(]*\))/).filter(Boolean).map(readColor);
    if (colors.length > 10) throw new InputError('Enter up to 10 colors.', 'Nhập tối đa 10 màu.');
    const original = colors.map(toHex), seen = names.map(([kind]) => colors.map((item) => toHex(simulate(item, kind)))), labels: L[] = [['Normal vision', 'Thị lực thường'], ...names.map(([, name]) => name)];
    const close = seen.map((row) => row.flatMap((a, i) => row.slice(i + 1).flatMap((b, j) => { const [p, q] = [formatOk(a), formatOk(b)]; return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b) < .06 ? [`${original[i]} / ${original[i + j + 1]}`] : []; })));
    return { svg: { markup: swatches([original, ...seen], labels.map(t)), name: 'color-blindness', alt: ['The colors as seen with four kinds of color blindness', 'Các màu khi nhìn với bốn dạng mù màu'] }, rows: names.map(([, name], index) => [name, close[index].length ? t(['Hard to tell apart: ', 'Khó phân biệt: ']) + close[index].join(', ') : t(['All colors stay distinct', 'Vẫn phân biệt được mọi màu'])]), note: ['A simulation of full color blindness; most people have a milder form.', 'Mô phỏng mức mù màu hoàn toàn; đa số người bị ở mức nhẹ hơn.'] };
  } },
];
function formatOk(hex: string) { const { L, C, h } = polar(readColor(hex)); return { L, a: C * Math.cos(h), b: C * Math.sin(h) }; }
