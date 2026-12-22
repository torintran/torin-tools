import { number, percent, setting } from '../../shared/quick-tool/fields.ts';
import { InputError, type Mode } from '../../shared/quick-tool/types.ts';

const positive = { min: 0 };
export const modes: readonly Mode[] = [
  { id: 'percentage-calculator', fields: [{ id: 'question', kind: 'select', label: ['Question', 'Câu hỏi'], options: [['of', ['What is A% of B?', 'A% của B là bao nhiêu?']], ['ratio', ['A is what % of B?', 'A bằng bao nhiêu % của B?']], ['whole', ['A is B% of what?', 'A là B% của số nào?']]] },
    number('a', 'A', '15'), number('b', 'B', '240')],
  run: (values, { num }) => {
    const a = Number(values.a), b = Number(values.b);
    if (values.question === 'of') return { rows: [[['Result', 'Kết quả'], num(a * b / 100)], [['A% added to B', 'B cộng A%'], num(b * (1 + a / 100))], [['A% taken off B', 'B trừ A%'], num(b * (1 - a / 100))]] };
    if (b === 0) throw new InputError('B cannot be 0 here.', 'B không được bằng 0.');
    return { rows: [[['Result', 'Kết quả'], values.question === 'ratio' ? num(a / b * 100) + '%' : num(a / b * 100)]] };
  } },
  { id: 'percentage-change-calculator', fields: [number('from', ['Old value', 'Giá trị cũ'], '80'), number('to', ['New value', 'Giá trị mới'], '100')], run: (values, { num }) => {
    const from = Number(values.from), to = Number(values.to);
    if (from === 0) throw new InputError('The change from 0 has no percentage.', 'Không tính được phần trăm khi giá trị cũ bằng 0.');
    const change = (to - from) / Math.abs(from) * 100;
    return { rows: [[change < 0 ? ['Decrease', 'Giảm'] : ['Increase', 'Tăng'], num(Math.abs(change), 4) + '%'], [['Difference', 'Chênh lệch'], num(to - from)], [['Multiplier', 'Hệ số'], '× ' + num(to / from, 4)]] };
  } },
  { id: 'discount-calculator', fields: [number('price', ['Original price', 'Giá gốc'], '120', positive), number('off', ['Discount', 'Giảm giá'], '25', { unit: percent, min: 0, max: 100 }), number('extra', ['Then another', 'Giảm thêm'], '10', { unit: percent, min: 0, max: 100, optional: true })],
    run: (values, { money, num }) => {
      const price = Number(values.price), final = price * (1 - Number(values.off) / 100) * (1 - Number(values.extra || 0) / 100);
      return { rows: [[['Sale price', 'Giá sau giảm'], money(final)], [['You save', 'Tiết kiệm'], money(price - final)], [['Total discount', 'Tổng mức giảm'], (price ? num((1 - final / price) * 100, 2) : '0') + '%']] };
    } },
  { id: 'tip-calculator', fields: [number('bill', ['Bill', 'Hóa đơn'], '86.5', positive), setting('tip', ['Tip', 'Tiền tip'], '15', { unit: percent, min: 0, max: 1000 }), setting('people', ['People', 'Số người'], '1', { min: 1, max: 10_000 })], run: (values, { money }) => {
    const bill = Number(values.bill), tip = bill * Number(values.tip) / 100, people = Math.floor(Number(values.people));
    return { rows: [[['Each person pays', 'Mỗi người trả'], money((bill + tip) / people)], [['Tip', 'Tiền tip'], money(tip)], [['Total', 'Tổng cộng'], money(bill + tip)], [['Tip per person', 'Tip mỗi người'], money(tip / people)]] };
  } },
  { id: 'vat-calculator', fields: [number('amount', ['Amount', 'Số tiền'], '100', positive), setting('rate', ['Tax rate', 'Thuế suất'], '10', { unit: percent, min: 0, max: 1000 }), { id: 'direction', kind: 'select', label: ['Amount is', 'Số tiền'], options: [['net', ['Before tax', 'Chưa gồm thuế']], ['gross', ['Tax included', 'Đã gồm thuế']]] }],
    run: (values, { money }) => {
      const amount = Number(values.amount), rate = Number(values.rate) / 100, gross = values.direction === 'gross';
      const net = gross ? amount / (1 + rate) : amount, total = gross ? amount : amount * (1 + rate);
      return { rows: [gross ? [['Before tax', 'Trước thuế'], money(net)] : [['With tax', 'Gồm thuế'], money(total)], [['Tax', 'Thuế'], money(total - net)], gross ? [['With tax', 'Gồm thuế'], money(total)] : [['Before tax', 'Trước thuế'], money(net)]] };
    } },
  { id: 'unit-price-calculator', fields: [number('priceA', ['Price A', 'Giá A'], '3.5', positive), number('sizeA', ['Size A', 'Khối lượng A'], '500'), number('priceB', ['Price B', 'Giá B'], '6.2', positive), number('sizeB', ['Size B', 'Khối lượng B'], '1000')], run: (values, { num, t }) => {
    if (Number(values.sizeA) <= 0 || Number(values.sizeB) <= 0) throw new InputError('Sizes must be more than 0.', 'Khối lượng phải lớn hơn 0.');
    const a = Number(values.priceA) / Number(values.sizeA), b = Number(values.priceB) / Number(values.sizeB);
    return { rows: [[['Better value', 'Đáng mua hơn'], a === b ? t(['Same price', 'Bằng nhau']) : a < b ? 'A' : 'B'], [['Cheaper by', 'Rẻ hơn'], (a === b ? '0' : num((1 - Math.min(a, b) / Math.max(a, b)) * 100, 1)) + '%'], [['A per unit', 'A mỗi đơn vị'], num(a)], [['B per unit', 'B mỗi đơn vị'], num(b)]], note: ['Use the same unit for both sizes, such as grams.', 'Dùng cùng một đơn vị cho cả hai, ví dụ gam.'] };
  } },
];
