import type { Field, Mode, Output } from '../../shared/quick-tool/types.ts';
import { barcodeSvg, code128, code39, ean13, ean8, itf, withCheck, type Bars } from './barcode.ts';

const look: readonly Field[] = [{ id: 'scale', kind: 'range', label: ['Bar width', 'Bề rộng vạch'], initial: '2', min: 1, max: 6, unit: 'px' }, { id: 'height', kind: 'range', label: ['Height', 'Chiều cao'], initial: '90', min: 30, max: 250, unit: 'px' }, { id: 'show', kind: 'check', label: ['Show the text below', 'Hiện chữ bên dưới'], initial: '1' }];
const draw = (bars: Bars, values: Readonly<Record<string, string>>, name: string, more: Output = {}): Output => ({ ...more, svg: { markup: barcodeSvg(bars, { scale: Number(values.scale), height: Number(values.height), showText: values.show === '1' }), name, alt: [`Barcode ${bars.text}`, `Mã vạch ${bars.text}`] } });
const note: Output['note'] = ['To sell a product in stores you need a number from GS1. This tool only draws it.', 'Để bán hàng trong siêu thị, bạn cần mã số do GS1 cấp. Công cụ này chỉ vẽ mã.'];

export const modes: readonly Mode[] = [
  { id: 'barcode-generator', fields: [{ id: 'text', kind: 'text', label: ['Text or number', 'Chữ hoặc số'], example: 'TORIN-2026-0042' }, { id: 'kind', kind: 'select', label: ['Barcode type', 'Loại mã'], options: [['code128', 'Code 128'], ['code39', 'Code 39'], ['itf14', 'ITF-14']] }, ...look], run: (values) => {
    const bars = values.kind === 'code39' ? code39(values.text.trim()) : values.kind === 'itf14' ? itf(withCheck(values.text, 14, 'ITF-14')) : code128(values.text.trim());
    return draw(bars, values, 'barcode');
  } },
  { id: 'ean-barcode-generator', fields: [{ id: 'digits', kind: 'text', label: ['Digits', 'Chữ số'], hint: ['12 or 13 for EAN-13, 7 or 8 for EAN-8', '12 hoặc 13 cho EAN-13, 7 hoặc 8 cho EAN-8'], example: '590123412345' }, ...look], run: (values) => {
    const small = values.digits.replace(/[\s-]/g, '').length <= 8, digits = withCheck(values.digits, small ? 8 : 13, small ? 'EAN-8' : 'EAN-13');
    return draw(small ? ean8(digits) : ean13(digits), values, 'ean', { rows: [[small ? 'EAN-8' : 'EAN-13', digits]], note });
  } },
  { id: 'upc-barcode-generator', fields: [{ id: 'upc', kind: 'text', label: ['Digits', 'Chữ số'], hint: ['11, or 12 with the check digit', '11, hoặc 12 nếu có số kiểm tra'], example: '03600029145' }, ...look], run: (values) => {
    const digits = withCheck(values.upc, 12, 'UPC-A');
    return draw({ ...ean13('0' + digits), text: digits }, values, 'upc', { rows: [['UPC-A', digits]], note });
  } },
];
