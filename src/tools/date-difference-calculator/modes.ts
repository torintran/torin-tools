import { date, number } from '../../shared/quick-tool/fields.ts';
import { InputError, type Context, type Field, type Mode } from '../../shared/quick-tool/types.ts';

/** Calendar dates as UTC midnights, so daylight saving time never adds or drops a day. */
const day = 86_400_000;
export function parseDate(value: string): number {
  const match = /^(\d{4,6})-(\d{2})-(\d{2})$/.exec(value);
  const time = match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : NaN;
  if (Number.isNaN(time) || Number(match![1]) < 100 || new Date(time).getUTCDate() !== Number(match![3])) throw new InputError('Enter a valid date.', 'Hãy nhập ngày hợp lệ.');
  return time;
}
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
const show = (time: number, { locale }: Context) => new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'full', timeZone: 'UTC' }).format(time);
export function today() { const now = new Date(); return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()); }

/** Adds calendar months; a day past the end of the month becomes its last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(time: number, months: number) {
  const from = new Date(time), first = Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + months, 1);
  const last = new Date(Date.UTC(new Date(first).getUTCFullYear(), new Date(first).getUTCMonth() + 1, 0)).getUTCDate();
  return first + (Math.min(from.getUTCDate(), last) - 1) * day;
}
export function difference(from: number, to: number) {
  const [start, end] = from <= to ? [from, to] : [to, from];
  const [a, b] = [new Date(start), new Date(end)];
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (addMonths(start, months) > end) months--;
  return { total: (end - start) / day, years: Math.floor(months / 12), months: months % 12, days: (end - addMonths(start, months)) / day };
}
/** Days from start to end, both included, that are not weekend days or holidays. */
export function workingDays(from: number, to: number, weekend: readonly number[], holidays: readonly number[]) {
  const [start, end] = from <= to ? [from, to] : [to, from], off = new Set(holidays);
  if (end - start > 366_000 * day) throw new InputError('Choose dates less than 1,000 years apart.', 'Hãy chọn hai ngày cách nhau dưới 1.000 năm.');
  let count = 0;
  for (let time = start; time <= end; time += day) if (!weekend.includes(new Date(time).getUTCDay()) && !off.has(time)) count++;
  return count;
}
/** ISO 8601 week: weeks start on Monday and week 1 holds the first Thursday. */
export function isoWeek(time: number) {
  const thursday = time + (4 - (new Date(time).getUTCDay() || 7)) * day, year = new Date(thursday).getUTCFullYear();
  return { year, week: 1 + Math.floor((thursday - Date.UTC(year, 0, 1)) / day / 7), monday: thursday - 3 * day };
}

const units = { d: 86400, h: 3600, m: 60, s: 1 } as const;
/** `1h 30m`, `2:20:00`, `45:10` (minutes:seconds) or `90s`, in seconds. */
export function parseDuration(value: string): number {
  const text = value.trim().toLowerCase();
  const clock = /^(-)?(\d+):([0-5]?\d)(?::([0-5]?\d))?$/.exec(text);
  if (clock) return (clock[1] ? -1 : 1) * (clock[4] === undefined ? Number(clock[2]) * 60 + Number(clock[3]) : Number(clock[2]) * 3600 + Number(clock[3]) * 60 + Number(clock[4]));
  const parts = /^(-)?\s*((?:\d+(?:\.\d+)?\s*(?:days?|d|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\s*)+)$/.exec(text);
  if (!parts) throw new InputError(`Cannot read “${value.trim().slice(0, 30)}”. Try 1h 30m or 2:20:00.`, `Không đọc được “${value.trim().slice(0, 30)}”. Thử 1h 30m hoặc 2:20:00.`);
  return (parts[1] ? -1 : 1) * [...parts[2].matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/g)].reduce((sum, [, amount, unit]) => sum + Number(amount) * units[unit as keyof typeof units], 0);
}
export function formatClock(seconds: number) {
  const size = Math.round(Math.abs(seconds)), pad = (value: number) => String(value).padStart(2, '0');
  return (seconds < 0 ? '-' : '') + Math.floor(size / 3600) + ':' + pad(Math.floor(size / 60) % 60) + ':' + pad(size % 60);
}
function isoDuration(seconds: number) {
  const size = Math.round(Math.abs(seconds));
  const parts = [[Math.floor(size / 3600), 'H'], [Math.floor(size / 60) % 60, 'M'], [size % 60, 'S']].filter(([amount]) => amount).map((part) => part.join('')).join('');
  return (seconds < 0 ? '-' : '') + 'PT' + (parts || '0S');
}

const span = ({ years, months, days }: ReturnType<typeof difference>, { num, t }: Context) => [years && num(years) + ' ' + t(['years', 'năm']), months && num(months) + ' ' + t(['months', 'tháng']), (days || !years && !months) && num(days) + ' ' + t(['days', 'ngày'])].filter(Boolean).join(' ');
const now: Partial<Field> = { optional: true, hint: ['Leave blank for today', 'Để trống nếu là hôm nay'] };
const orToday = (value: string | undefined) => value?.trim() ? parseDate(value) : today();

export const modes: readonly Mode[] = [
  { id: 'date-difference-calculator', fields: [date('from', ['From', 'Từ ngày'], '2026-01-31'), date('to', ['To', 'Đến ngày'], '2026-12-25', now)], run: (values, context) => {
    const from = parseDate(values.from), to = orToday(values.to), result = difference(from, to), { num, t } = context;
    return { rows: [[['Days between', 'Số ngày'], num(result.total)], [['In calendar units', 'Theo năm, tháng, ngày'], span(result, context)], [['Weeks', 'Tuần'], num(Math.floor(result.total / 7)) + (result.total % 7 ? ' + ' + num(result.total % 7) + ' ' + t(['days', 'ngày']) : '')], [['Working days (Mon–Fri, both included)', 'Ngày làm việc (T2–T6, tính cả hai ngày)'], num(workingDays(from, to, [0, 6], []))]] };
  } },
  { id: 'add-days-calculator', fields: [date('start', ['Start date', 'Ngày bắt đầu'], '2026-01-31', now), { id: 'direction', kind: 'select', label: ['Direction', 'Hướng'], options: [['1', ['Add', 'Cộng']], ['-1', ['Subtract', 'Trừ']]] }, number('amount', ['Amount', 'Số lượng'], '90', { min: 0, max: 1_000_000 }), { id: 'unit', kind: 'select', label: ['Unit', 'Đơn vị'], options: [['days', ['Days', 'Ngày']], ['weeks', ['Weeks', 'Tuần']], ['months', ['Months', 'Tháng']], ['years', ['Years', 'Năm']]] }],
    run: (values, context) => {
      const start = orToday(values.start), amount = Math.floor(Number(values.amount)) * Number(values.direction);
      const result = values.unit === 'days' ? start + amount * day : values.unit === 'weeks' ? start + amount * 7 * day : addMonths(start, amount * (values.unit === 'years' ? 12 : 1));
      if (!(result >= Date.UTC(100, 0, 1)) || result > Date.UTC(9999, 11, 31)) throw new InputError('The result is outside the years 100–9999.', 'Kết quả nằm ngoài khoảng năm 100–9999.');
      return { rows: [[['Date', 'Ngày'], show(result, context)], ['ISO 8601', iso(result)], [['Days from start', 'Số ngày từ ngày bắt đầu'], context.num((result - start) / day)]] };
    } },
  { id: 'age-calculator', fields: [date('birth', ['Date of birth', 'Ngày sinh'], '1995-08-20'), date('on', ['Age on', 'Tính đến ngày'], '2026-12-22', now)], run: (values, context) => {
    const birth = parseDate(values.birth), on = orToday(values.on);
    if (birth > on) throw new InputError('The date of birth is after the other date.', 'Ngày sinh nằm sau ngày cần tính.');
    const result = difference(birth, on), next = addMonths(birth, (result.years + 1) * 12);
    return { rows: [[['Age', 'Tuổi'], span(result, context)], [['Next birthday', 'Sinh nhật kế tiếp'], show(next, context)], [['Days until then', 'Còn lại (ngày)'], context.num((next - on) / day)], [['Days lived', 'Số ngày đã sống'], context.num(result.total)]] };
  } },
  { id: 'working-days-calculator', fields: [date('from', ['From', 'Từ ngày'], '2026-12-01'), date('to', ['To', 'Đến ngày'], '2026-12-31'), { id: 'weekend', kind: 'select', label: ['Weekend', 'Ngày nghỉ cuối tuần'], options: [['0,6', ['Saturday and Sunday', 'Thứ Bảy và Chủ Nhật']], ['0', ['Sunday only', 'Chỉ Chủ Nhật']], ['5,6', ['Friday and Saturday', 'Thứ Sáu và Thứ Bảy']]] },
    { id: 'holidays', kind: 'text', optional: true, label: ['Holidays (optional)', 'Ngày lễ (không bắt buộc)'], placeholder: '2026-12-25, 2027-01-01', example: '2026-12-25' }],
  run: (values, { num }) => {
    const from = parseDate(values.from), to = parseDate(values.to), holidays = (values.holidays ?? '').split(/[\s,;]+/).filter(Boolean).map(parseDate), total = Math.abs(to - from) / day + 1;
    const count = workingDays(from, to, values.weekend.split(',').map(Number), holidays);
    return { rows: [[['Working days', 'Ngày làm việc'], num(count)], [['Calendar days', 'Tổng số ngày'], num(total)], [['Days off', 'Ngày nghỉ'], num(total - count)]], note: ['Both dates are included.', 'Tính cả ngày đầu và ngày cuối.'] };
  } },
  { id: 'week-number-calculator', fields: [date('date', ['Date', 'Ngày'], '2026-12-22', now)], run: (values, context) => {
    const time = orToday(values.date), { week, year, monday } = isoWeek(time), start = Date.UTC(new Date(time).getUTCFullYear(), 0, 1);
    return { rows: [[['ISO week', 'Tuần ISO'], `${year}-W${String(week).padStart(2, '0')}`], [['Week starts', 'Tuần bắt đầu'], show(monday, context)], [['Week ends', 'Tuần kết thúc'], show(monday + 6 * day, context)], [['Day of the year', 'Ngày thứ mấy trong năm'], context.num((time - start) / day + 1)]] };
  } },
  { id: 'time-duration-calculator', textless: true, fields: [{ id: 'durations', kind: 'area', label: ['Durations, one per line', 'Khoảng thời gian, mỗi dòng một mục'], hint: ['Start a line with − to subtract', 'Thêm dấu − ở đầu dòng để trừ'], placeholder: '1h 30m', example: '1h 30m\n2:20:00\n-45m' }], run: (values, { num }) => {
    const total = values.durations.split(/\r?\n/).filter((line) => line.trim()).reduce((sum, line) => sum + parseDuration(line.replace(/^\s*[−–]/, '-')), 0);
    return { rows: [[['Total (h:mm:ss)', 'Tổng (giờ:phút:giây)'], formatClock(total)], [['Hours', 'Giờ'], num(total / 3600, 4)], [['Minutes', 'Phút'], num(total / 60, 4)], [['Seconds', 'Giây'], num(total)], ['ISO 8601', isoDuration(total)]] };
  } },
];
