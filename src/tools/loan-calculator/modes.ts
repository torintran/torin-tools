import { number, percent, setting, years } from '../../shared/quick-tool/fields.ts';
import { InputError, type Context, type Field, type Mode, type Output } from '../../shared/quick-tool/types.ts';

/** Equal monthly payment of an annuity loan; `monthly` is the monthly rate. */
export function monthlyPayment(principal: number, monthly: number, months: number) {
  // expm1/log1p keep tiny rates accurate.
  return monthly === 0 ? principal / months : principal * monthly / -Math.expm1(-months * Math.log1p(monthly));
}

/** Balance after `months` with a contribution at the end of each month; `perYear` is how often interest compounds. */
export function futureValue(start: number, monthlyAdd: number, rate: number, perYear: number, months: number) {
  const monthly = Math.expm1(perYear / 12 * Math.log1p(rate / perYear));
  const growth = Math.exp(months * Math.log1p(monthly));
  return start * growth + monthlyAdd * (monthly === 0 ? months : (growth - 1) / monthly);
}

function schedule(principal: number, rate: number, months: number, { money, num }: Context, extra: Output['rows'] = []): Output {
  const monthly = rate / 1200, payment = monthlyPayment(principal, monthly, months);
  const rows: string[][] = [];
  let balance = principal, interest = 0, paid = 0;
  for (let month = 1; month <= months; month++) {
    const part = balance * monthly;
    interest += part; paid += payment - part; balance = Math.max(0, balance - (payment - part));
    if (month % 12 && month !== months) continue;
    rows.push([num(Math.ceil(month / 12)), money(paid), money(interest), money(month === months ? 0 : balance)]);
    interest = 0; paid = 0;
  }
  return { rows: [[['Monthly payment', 'Trả mỗi tháng'], money(payment)], ...extra, [['Total interest', 'Tổng tiền lãi'], money(payment * months - principal)], [['Total paid', 'Tổng phải trả'], money(payment * months)]],
    table: { head: [['Year', 'Năm'], ['Principal paid', 'Trả gốc'], ['Interest paid', 'Trả lãi'], ['Balance left', 'Còn nợ']], rows } };
}

const amount = (id: string, en: string, vi: string, example: string, more: Partial<Field> = {}) => number(id, [en, vi], example, { min: 0, max: 1e13, ...more });
const rate = (example = '6'): Field => number('rate', ['Annual interest rate', 'Lãi suất năm'], example, { unit: percent, min: 0, max: 1000 });
const term = (example: string): Field => number('years', ['Term', 'Thời hạn'], example, { unit: years, min: 0.1, max: 100 });
const months = (value: string) => Math.max(1, Math.round(Number(value) * 12));
const compounding: Field = { id: 'compounding', kind: 'select', label: ['Compounding', 'Nhập lãi'], options: [['12', ['Monthly', 'Hằng tháng']], ['4', ['Quarterly', 'Hằng quý']], ['1', ['Yearly', 'Hằng năm']], ['365', ['Daily', 'Hằng ngày']]] };

function growth(start: number, add: number, annual: number, perYear: number, total: number, { money, num }: Context): Output {
  const final = futureValue(start, add, annual, perYear, total), contributed = start + add * total;
  const rows = Array.from({ length: Math.ceil(total / 12) }, (_, index) => {
    const month = Math.min(total, (index + 1) * 12), balance = futureValue(start, add, annual, perYear, month), put = start + add * month;
    return [num(index + 1), money(balance), money(put), money(balance - put)];
  });
  return { rows: [[['Final balance', 'Số dư cuối kỳ'], money(final)], [['Total contributed', 'Tổng tiền góp'], money(contributed)], [['Interest earned', 'Tiền lãi'], money(final - contributed)]],
    table: { head: [['Year', 'Năm'], ['Balance', 'Số dư'], ['Contributed', 'Đã góp'], ['Interest', 'Tiền lãi']], rows } };
}

export const modes: readonly Mode[] = [
  { id: 'loan-calculator', fields: [amount('principal', 'Loan amount', 'Số tiền vay', '20000'), rate('7'), term('5')], run: (values, context) => schedule(Number(values.principal), Number(values.rate), months(values.years), context) },
  { id: 'mortgage-calculator', fields: [amount('price', 'Home price', 'Giá nhà', '350000'), amount('down', 'Down payment', 'Trả trước', '70000'), rate('6'), term('30'), amount('costs', 'Yearly tax and insurance', 'Thuế và bảo hiểm mỗi năm', '4800', { optional: true })], run: (values, context) => {
    const loan = Number(values.price) - Number(values.down);
    if (loan <= 0) throw new InputError('The down payment must be less than the price.', 'Tiền trả trước phải nhỏ hơn giá nhà.');
    const costs = Number(values.costs || 0) / 12, payment = monthlyPayment(loan, Number(values.rate) / 1200, months(values.years));
    return schedule(loan, Number(values.rate), months(values.years), context, [...(costs ? [[['With tax and insurance', 'Gồm thuế và bảo hiểm'], context.money(payment + costs)] as const] : []), [['Loan amount', 'Số tiền vay'], context.money(loan)]]);
  } },
  { id: 'compound-interest-calculator', fields: [amount('start', 'Starting amount', 'Số tiền ban đầu', '10000'), rate('7'), term('20'), amount('add', 'Added each month', 'Góp thêm mỗi tháng', '200', { optional: true }), compounding],
    run: (values, context) => growth(Number(values.start), Number(values.add || 0), Number(values.rate) / 100, Number(values.compounding), months(values.years), context) },
  { id: 'simple-interest-calculator', fields: [amount('start', 'Starting amount', 'Số tiền ban đầu', '10000'), rate('5'), term('3')], run: (values, { money }) => {
    const interest = Number(values.start) * Number(values.rate) / 100 * Number(values.years);
    return { rows: [[['Interest', 'Tiền lãi'], money(interest)], [['Total', 'Tổng cộng'], money(Number(values.start) + interest)]] };
  } },
  { id: 'investment-calculator', fields: [amount('add', 'Invested each month', 'Đầu tư mỗi tháng', '300'), number('rate', ['Expected yearly return', 'Lợi nhuận kỳ vọng mỗi năm'], '8', { unit: percent, min: 0, max: 1000 }), term('15')],
    run: (values, context) => ({ ...growth(0, Number(values.add), Number(values.rate) / 100, 12, months(values.years), context), note: ['An estimate at a steady return; real returns go up and down.', 'Ước tính với lợi nhuận đều; thực tế có tăng có giảm.'] }) },
  { id: 'savings-goal-calculator', fields: [amount('goal', 'Goal', 'Mục tiêu', '15000'), amount('start', 'Saved so far', 'Đã có', '2000'), amount('add', 'Saved each month', 'Tiết kiệm mỗi tháng', '400'), setting('rate', ['Annual interest rate', 'Lãi suất năm'], '0', { unit: percent, min: 0, max: 1000 })], run: (values, { money, num, t }) => {
    const goal = Number(values.goal), start = Number(values.start), add = Number(values.add), annual = Number(values.rate) / 100;
    let count = 0;
    while (futureValue(start, add, annual, 12, count) < goal - 1e-9) if (++count > 1200) throw new InputError('This takes more than 100 years. Save more each month.', 'Cần hơn 100 năm. Hãy tăng số tiền tiết kiệm mỗi tháng.');
    const final = futureValue(start, add, annual, 12, count);
    return { rows: [[['Time needed', 'Thời gian cần'], [Math.floor(count / 12) && num(Math.floor(count / 12)) + ' ' + t(years), count % 12 && num(count % 12) + ' ' + t(['months', 'tháng'])].filter(Boolean).join(' ') || t(['Already reached', 'Đã đạt'])], [['Balance then', 'Số dư lúc đó'], money(final)], [['Interest earned', 'Tiền lãi'], money(final - start - add * count)]] };
  } },
  { id: 'cagr-calculator', fields: [amount('start', 'Starting value', 'Giá trị ban đầu', '1000'), amount('end', 'Ending value', 'Giá trị cuối', '2500'), number('years', ['Years', 'Số năm'], '6', { min: 0.01, max: 1000 })], run: (values, { num }) => {
    const start = Number(values.start), end = Number(values.end);
    if (start <= 0) throw new InputError('The starting value must be more than 0.', 'Giá trị ban đầu phải lớn hơn 0.');
    return { rows: [['CAGR', num(((end / start) ** (1 / Number(values.years)) - 1) * 100, 2) + '%'], [['Total growth', 'Tổng tăng trưởng'], num((end / start - 1) * 100, 2) + '%']] };
  } },
  { id: 'inflation-calculator', fields: [amount('start', 'Amount today', 'Số tiền hôm nay', '1000'), setting('rate', ['Yearly inflation', 'Lạm phát mỗi năm'], '3', { unit: percent, min: -50, max: 1000 }), number('years', ['Years', 'Số năm'], '10', { min: 0, max: 200 })], run: (values, { money, num }) => {
    const factor = (1 + Number(values.rate) / 100) ** Number(values.years), start = Number(values.start);
    return { rows: [[['Same goods will cost', 'Cùng món hàng sẽ có giá'], money(start * factor)], [['Buying power of the money', 'Sức mua của số tiền'], money(start / factor)], [['Prices change by', 'Giá thay đổi'], num((factor - 1) * 100, 1) + '%']] };
  } },
  { id: 'rule-of-72-calculator', fields: [number('rate', ['Yearly return', 'Lợi nhuận mỗi năm'], '8', { unit: percent, min: 0.01, max: 1000 })], run: (values, { num, t }) => ({ rows: [[['Doubles in about', 'Gấp đôi sau khoảng'], num(72 / Number(values.rate), 1) + ' ' + t(years)], [['Exact time', 'Thời gian chính xác'], num(Math.LN2 / Math.log1p(Number(values.rate) / 100), 2) + ' ' + t(years)]] }) },
];
