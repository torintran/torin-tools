import { number, setting } from '../../shared/quick-tool/fields.ts';
import { InputError, type Mode } from '../../shared/quick-tool/types.ts';

const pixels = { unit: 'px', min: 1, max: 1_000_000 };
const divisor = (a: number, b: number): number => b ? divisor(b, a % b) : a;
export function ratio(width: number, height: number) { const common = divisor(Math.round(width), Math.round(height)); return `${Math.round(width) / common}:${Math.round(height) / common}`; }

export const modes: readonly Mode[] = [
  { id: 'aspect-ratio-calculator', fields: [number('width', ['Width', 'Chiều rộng'], '1920', pixels), number('height', ['Height', 'Chiều cao'], '1080', pixels), number('newWidth', ['New width (optional)', 'Chiều rộng mới (không bắt buộc)'], '1280', { ...pixels, optional: true }), number('newHeight', ['or new height (optional)', 'hoặc chiều cao mới (không bắt buộc)'], '', { ...pixels, optional: true, example: undefined })], run: (values, { num }) => {
    const width = Number(values.width), height = Number(values.height);
    const size = values.newWidth ? [Number(values.newWidth), Number(values.newWidth) * height / width] : values.newHeight ? [Number(values.newHeight) * width / height, Number(values.newHeight)] : undefined;
    return { rows: [[['Aspect ratio', 'Tỷ lệ khung hình'], ratio(width, height)], ...(size ? [[['New size', 'Kích thước mới'], `${num(size[0], 2)} × ${num(size[1], 2)}`] as const] : []), [['Decimal', 'Thập phân'], num(width / height, 4) + ':1'], [['Pixels', 'Số pixel'], num(width * height / 1e6, 2) + ' MP']] };
  } },
  { id: 'print-size-calculator', fields: [number('width', ['Width', 'Chiều rộng'], '3000', pixels), number('height', ['Height', 'Chiều cao'], '2000', pixels), setting('dpi', ['Resolution', 'Độ phân giải'], '300', { unit: 'DPI', min: 1, max: 10_000 })], run: (values, { num }) => {
    const [width, height] = [Number(values.width), Number(values.height)].map((size) => size / Number(values.dpi));
    return { rows: [[['Print size (cm)', 'Kích thước in (cm)'], `${num(width * 2.54, 1)} × ${num(height * 2.54, 1)}`], [['Print size (inches)', 'Kích thước in (inch)'], `${num(width, 2)} × ${num(height, 2)}`], [['Pixels', 'Số pixel'], num(Number(values.width) * Number(values.height) / 1e6, 2) + ' MP']], note: ['300 DPI is usual for photos held in the hand; posters seen from afar need less.', '300 DPI thường dùng cho ảnh cầm tay; poster nhìn từ xa cần ít hơn.'] };
  } },
  { id: 'px-to-rem-converter', fields: [number('size', ['Size', 'Kích thước'], '24', { min: -100_000, max: 100_000 }), { id: 'unit', kind: 'select', label: ['Unit', 'Đơn vị'], options: [['px', 'px'], ['rem', 'rem / em']] }, setting('root', ['Root font size', 'Cỡ chữ gốc'], '16', { unit: 'px', min: 1, max: 1000 })], run: (values, { num }) => {
    const root = Number(values.root), size = Number(values.size), px = values.unit === 'px' ? size : size * root;
    const css = (value: number, unit: string) => Number(value.toFixed(5)) + unit;
    return { rows: [values.unit === 'px' ? ['rem', css(px / root, 'rem')] : ['px', css(px, 'px')], ['em', css(px / root, 'em')], ['pt', css(px * 0.75, 'pt')], [['% of root', '% cỡ chữ gốc'], num(px / root * 100, 2) + '%']] };
  } },
  { id: 'pixel-density-calculator', fields: [number('width', ['Width', 'Chiều rộng'], '2560', pixels), number('height', ['Height', 'Chiều cao'], '1440', pixels), number('diagonal', ['Screen diagonal', 'Đường chéo màn hình'], '27', { unit: 'in', min: 0.1, max: 10_000 })], run: (values, { num }) => {
    const width = Number(values.width), height = Number(values.height), ppi = Math.hypot(width, height) / Number(values.diagonal);
    if (!ppi) throw new InputError('Enter the screen size.', 'Hãy nhập kích thước màn hình.');
    return { rows: [['PPI', num(ppi, 1)], [['Dot pitch', 'Khoảng cách điểm ảnh'], num(25.4 / ppi, 4) + ' mm'], [['Aspect ratio', 'Tỷ lệ khung hình'], ratio(width, height)], [['Pixels', 'Số pixel'], num(width * height / 1e6, 2) + ' MP']] };
  } },
];
