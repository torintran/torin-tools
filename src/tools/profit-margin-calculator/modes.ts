import { number, percent, setting } from '../../shared/quick-tool/fields.ts';
import { InputError, type Context, type Field, type L, type Mode, type Output } from '../../shared/quick-tool/types.ts';

const amount = (id: string, en: string, vi: string, example: string, more: Partial<Field> = {}) => number(id, [en, vi], example, { min: 0, max: 1e13, ...more });
const values = (record: Readonly<Record<string, string>>) => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, Number(value || 0)]));
function divide(top: number, bottom: number, en: string, vi: string) { if (!bottom) throw new InputError(`${en} must be more than 0.`, `${vi} phải lớn hơn 0.`); return top / bottom; }
const calculator = (id: string, fields: readonly Field[], run: (input: Record<string, number>, context: Context) => Output): Mode => ({ id, fields, run: (record, context) => run(values(record), context) });
const spend = amount('spend', 'Ad spend', 'Chi phí quảng cáo', '500');
const clicks = amount('clicks', 'Clicks', 'Lượt nhấp', '400');
const impressions = amount('impressions', 'Impressions', 'Lượt hiển thị', '50000');
const profit: L = ['Profit', 'Lợi nhuận'];

export const modes: readonly Mode[] = [
  calculator('profit-margin-calculator', [amount('cost', 'Cost', 'Giá vốn', '60'), amount('price', 'Selling price', 'Giá bán', '100')], ({ cost, price }, { num, money }) => ({ rows: [[['Margin', 'Biên lợi nhuận'], num(divide(price - cost, price, 'The selling price', 'Giá bán') * 100, 2) + '%'], [profit, money(price - cost)], ['Markup', cost ? num((price - cost) / cost * 100, 2) + '%' : '–']] })),
  calculator('markup-calculator', [amount('cost', 'Cost', 'Giá vốn', '60'), number('markup', 'Markup', '50', { unit: percent, min: 0, max: 100_000 })], ({ cost, markup }, { num, money }) => { const price = cost * (1 + markup / 100); return { rows: [[['Selling price', 'Giá bán'], money(price)], [profit, money(price - cost)], [['Margin', 'Biên lợi nhuận'], price ? num((price - cost) / price * 100, 2) + '%' : '–']] }; }),
  calculator('break-even-calculator', [amount('fixed', 'Fixed costs', 'Chi phí cố định', '12000'), amount('price', 'Price per unit', 'Giá bán mỗi sản phẩm', '45'), amount('variable', 'Cost per unit', 'Chi phí mỗi sản phẩm', '20')], ({ fixed, price, variable }, { num, money }) => {
    if (price <= variable) throw new InputError('The price must be higher than the cost per unit, or sales never cover the fixed costs.', 'Giá bán phải cao hơn chi phí mỗi sản phẩm thì mới hòa vốn được.');
    const units = Math.ceil(Number((fixed / (price - variable)).toPrecision(14)));
    return { rows: [[['Units to break even', 'Số lượng để hòa vốn'], num(units)], [['Revenue needed', 'Doanh thu cần đạt'], money(units * price)], [['Profit per extra unit', 'Lãi mỗi sản phẩm thêm'], money(price - variable)]] };
  }),
  calculator('roi-calculator', [amount('invested', 'Invested', 'Tiền đầu tư', '5000'), amount('returned', 'Got back', 'Tiền thu về', '6500'), number('years', ['Years (optional)', 'Số năm (không bắt buộc)'], '2', { optional: true, min: 0.01, max: 1000 })], ({ invested, returned, years }, { num, money }) => { const ratio = divide(returned, invested, 'The amount invested', 'Tiền đầu tư'); return { rows: [['ROI', num((ratio - 1) * 100, 2) + '%'], [['Net gain', 'Lãi ròng'], money(returned - invested)], ...(years ? [[['Per year', 'Mỗi năm'], num((ratio ** (1 / years) - 1) * 100, 2) + '%'] as const] : [])] }; }),
  calculator('roas-calculator', [amount('revenue', 'Revenue from ads', 'Doanh thu từ quảng cáo', '2400'), spend], ({ revenue, spend: cost }, { num, money }) => { const ratio = divide(revenue, cost, 'Ad spend', 'Chi phí quảng cáo'); return { rows: [['ROAS', num(ratio, 2) + '×'], [['As a percentage', 'Theo phần trăm'], num(ratio * 100, 1) + '%'], [['Revenue minus ad spend', 'Doanh thu trừ quảng cáo'], money(revenue - cost)]] }; }),
  calculator('cpm-calculator', [spend, impressions], ({ spend: cost, impressions: views }, { money }) => ({ rows: [['CPM', money(divide(cost, views, 'Impressions', 'Lượt hiển thị') * 1000)]], note: ['Cost per 1,000 impressions.', 'Chi phí cho 1.000 lượt hiển thị.'] })),
  calculator('cpc-calculator', [spend, clicks], ({ spend: cost, clicks: count }, { num }) => ({ rows: [['CPC', num(divide(cost, count, 'Clicks', 'Lượt nhấp'), 4)]] })),
  calculator('ctr-calculator', [clicks, impressions], ({ clicks: count, impressions: views }, { num }) => ({ rows: [['CTR', num(divide(count, views, 'Impressions', 'Lượt hiển thị') * 100, 3) + '%']] })),
  calculator('conversion-rate-calculator', [amount('conversions', 'Conversions', 'Lượt chuyển đổi', '30'), amount('visitors', 'Visitors', 'Lượt truy cập', '1200'), { ...spend, optional: true }], ({ conversions, visitors, spend: cost }, { num, money }) => ({ rows: [[['Conversion rate', 'Tỷ lệ chuyển đổi'], num(divide(conversions, visitors, 'Visitors', 'Lượt truy cập') * 100, 2) + '%'], ...(cost && conversions ? [[['Cost per conversion', 'Chi phí mỗi chuyển đổi'], money(cost / conversions)] as const] : [])] })),
  calculator('commission-calculator', [amount('sales', 'Sales', 'Doanh số', '25000'), number('rate', ['Commission rate', 'Tỷ lệ hoa hồng'], '8', { unit: percent, min: 0, max: 100 }), amount('base', 'Base pay (optional)', 'Lương cơ bản (không bắt buộc)', '1500', { optional: true })], ({ sales, rate, base }, { money }) => ({ rows: [[['Commission', 'Hoa hồng'], money(sales * rate / 100)], [['Total earnings', 'Tổng thu nhập'], money(sales * rate / 100 + base)]] })),
  { id: 'salary-calculator', fields: [amount('pay', 'Pay', 'Mức lương', '25'), { id: 'per', kind: 'select', label: ['Per', 'Tính theo'], options: [['hour', ['Hour', 'Giờ']], ['week', ['Week', 'Tuần']], ['month', ['Month', 'Tháng']], ['year', ['Year', 'Năm']]] }, setting('hours', ['Hours per week', 'Số giờ mỗi tuần'], '40', { min: 0.5, max: 168 }), setting('weeks', ['Paid weeks per year', 'Số tuần được trả lương mỗi năm'], '52', { min: 1, max: 52 })], run: (input, { money }) => {
    const pay = Number(input.pay), hours = Number(input.hours), weeks = Number(input.weeks);
    const year = pay * { hour: hours * weeks, week: weeks, month: 12, year: 1 }[input.per as 'hour'];
    return { rows: [[['Per year', 'Mỗi năm'], money(year)], [['Per month', 'Mỗi tháng'], money(year / 12)], [['Per week', 'Mỗi tuần'], money(year / weeks)], [['Per hour', 'Mỗi giờ'], money(year / weeks / hours)]], note: ['Before tax.', 'Chưa trừ thuế.'] };
  } },
  calculator('freelance-rate-calculator', [amount('income', 'Income you want per year', 'Thu nhập mong muốn mỗi năm', '60000'), amount('costs', 'Business costs per year', 'Chi phí công việc mỗi năm', '6000'), setting('tax', ['Tax', 'Thuế'], '20', { unit: percent, min: 0, max: 95 }), setting('weeks', ['Working weeks', 'Số tuần làm việc'], '46', { min: 1, max: 52 }), setting('hours', ['Billable hours per week', 'Giờ tính phí mỗi tuần'], '25', { min: 1, max: 100 })], ({ income, costs, tax, weeks, hours }, { money }) => {
    const total = income / (1 - tax / 100) + costs, hourly = total / weeks / hours;
    return { rows: [[['Hourly rate', 'Giá mỗi giờ'], money(hourly)], [['Day rate (8 hours)', 'Giá mỗi ngày (8 giờ)'], money(hourly * 8)], [['Revenue needed per year', 'Doanh thu cần mỗi năm'], money(total)]] };
  }),
];
