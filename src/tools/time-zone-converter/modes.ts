import { InputError, type Context, type Field, type L, type Mode } from '../../shared/quick-tool/types.ts';
import { DateTimeError, parseDateTime } from '../date-time-converter/convert.ts';
import { formatOffset, fromWallTime, isoWithOffset, isZone, offsetAt } from './zones.ts';

const cities: readonly (readonly [zone: string, name: L])[] = [['UTC', 'UTC'], ['Pacific/Honolulu', 'Honolulu'], ['America/Los_Angeles', 'Los Angeles'], ['America/Denver', 'Denver'], ['America/Chicago', 'Chicago'], ['America/New_York', 'New York'], ['America/Sao_Paulo', 'São Paulo'], ['Europe/London', ['London', 'Luân Đôn']], ['Europe/Paris', 'Paris'], ['Europe/Berlin', 'Berlin'], ['Africa/Cairo', ['Cairo', 'Cairo']], ['Africa/Lagos', 'Lagos'], ['Africa/Johannesburg', 'Johannesburg'], ['Europe/Istanbul', 'Istanbul'], ['Europe/Moscow', ['Moscow', 'Moskva']], ['Asia/Dubai', 'Dubai'], ['Asia/Karachi', 'Karachi'], ['Asia/Kolkata', ['Mumbai, Delhi', 'Mumbai, Delhi']], ['Asia/Dhaka', 'Dhaka'], ['Asia/Bangkok', ['Bangkok', 'Bangkok']], ['Asia/Ho_Chi_Minh', ['Ho Chi Minh City, Hanoi', 'TP. Hồ Chí Minh, Hà Nội']], ['Asia/Jakarta', 'Jakarta'], ['Asia/Shanghai', ['Shanghai, Beijing', 'Thượng Hải, Bắc Kinh']], ['Asia/Singapore', 'Singapore'], ['Asia/Hong_Kong', ['Hong Kong', 'Hồng Kông']], ['Asia/Taipei', ['Taipei', 'Đài Bắc']], ['Asia/Manila', 'Manila'], ['Australia/Perth', 'Perth'], ['Asia/Tokyo', 'Tokyo'], ['Asia/Seoul', 'Seoul'], ['Australia/Sydney', 'Sydney'], ['Pacific/Auckland', 'Auckland']];
const known = new Set(cities.map(([zone]) => zone));
const zoneOptions: NonNullable<Field['options']> = [...cities, ...Intl.supportedValuesOf('timeZone').filter((zone) => !known.has(zone) && isZone(zone)).map((zone) => [zone, zone.replaceAll('_', ' ')] as const)];
const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
const local = zoneOptions.some(([zone]) => zone === here) ? here : 'UTC';
const show = (time: number, zone: string, { locale }: Context) => new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-US', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(time);
const zoneTable = (time: number, context: Context) => ({ head: [['City', 'Thành phố'], ['Time', 'Giờ'], 'UTC'] as L[], rows: [...cities].map(([zone, name]) => ({ offset: offsetAt(time, zone), zone, name })).sort((a, b) => a.offset - b.offset).map(({ offset, zone, name }) => [context.t(name), show(time, zone, context), formatOffset(offset)]) });
function parse(text: string) {
  try { return parseDateTime(text).instant.getTime(); } catch (error) {
    if (error instanceof DateTimeError) throw new InputError('This date is not recognized. Try 2026-12-22 14:30 or a Unix timestamp.', 'Không nhận ra ngày này. Hãy thử 2026-12-22 14:30 hoặc Unix timestamp.');
    throw error;
  }
}
const units: readonly (readonly [Intl.RelativeTimeFormatUnit, number])[] = [['year', 31_556_952], ['month', 2_629_746], ['week', 604_800], ['day', 86_400], ['hour', 3600], ['minute', 60], ['second', 1]];
const zone = (id: string, label: L, initial: string): Field => ({ id, kind: 'select', label, initial, options: zoneOptions });

export const modes: readonly Mode[] = [
  { id: 'time-zone-converter', fields: [{ id: 'when', kind: 'datetime-local', label: ['Date and time', 'Ngày giờ'], example: '2026-12-22T09:00' }, zone('from', ['From', 'Từ'], local), zone('to', ['To', 'Sang'], local === 'America/New_York' ? 'Europe/London' : 'America/New_York')], run: (values, context) => {
    const { time, problem } = fromWallTime(values.when, values.from), offset = offsetAt(time, values.to), difference = (offset - offsetAt(time, values.from)) / 60;
    return { rows: [[values.to.replaceAll('_', ' '), show(time, values.to, context)], [values.from.replaceAll('_', ' '), show(time, values.from, context)], [['Difference', 'Chênh lệch'], `${difference > 0 ? '+' : ''}${context.num(difference, 2)} h`], ...(values.from === 'UTC' || values.to === 'UTC' ? [] : [['UTC', show(time, 'UTC', context)] as const]), ['ISO 8601', isoWithOffset(time, offset)]], table: zoneTable(time, context),
      note: problem === 'twice' ? ['Clocks go back that day, so this time happens twice. The first one is used.', 'Hôm đó đồng hồ lùi giờ nên giờ này xảy ra hai lần. Kết quả dùng lần đầu.'] : problem ? ['Clocks go forward then, so this time does not exist. The result is moved on by the skipped time.', 'Lúc đó đồng hồ nhảy tới nên giờ này không tồn tại. Kết quả được dời theo phần giờ bị bỏ qua.'] : undefined };
  } },
  { id: 'world-clock', tick: true, wide: true, fields: [zone('home', ['Your time zone', 'Múi giờ của bạn'], local)], run: (values, context) => { const now = Date.now(); return { rows: [[values.home.replaceAll('_', ' '), show(now, values.home, context) + ':' + String(Math.floor(now / 1000) % 60).padStart(2, '0')]], table: zoneTable(now, context) }; } },
  { id: 'iso-8601-formatter', fields: [{ id: 'date', kind: 'text', label: ['Date', 'Ngày'], hint: ['Most formats, or a Unix timestamp', 'Hầu hết định dạng, hoặc Unix timestamp'], example: '2026-12-22 14:30' }, zone('zone', ['Show in', 'Hiện theo'], local)], run: (values) => {
    const time = parse(values.date), offset = offsetAt(time, values.zone), full = isoWithOffset(time, offset), utc = new Date(time).toISOString();
    const day = new Date(Date.parse(full.slice(0, 10))), thursday = new Date(day.getTime() + (3 - (day.getUTCDay() + 6) % 7) * 86_400_000), first = Date.UTC(thursday.getUTCFullYear(), 0, 1);
    return { rows: [['ISO 8601', full], ['UTC', utc.replace('.000', '')], [['With milliseconds', 'Có mili giây'], utc], [['Date', 'Ngày'], full.slice(0, 10)], [['Basic format', 'Dạng rút gọn'], utc.replace(/\.\d+/, '').replace(/[-:]/g, '')], [['Week date', 'Ngày theo tuần'], `${thursday.getUTCFullYear()}-W${String(Math.floor((thursday.getTime() - first) / 604_800_000) + 1).padStart(2, '0')}-${(day.getUTCDay() + 6) % 7 + 1}`], [['Day of the year', 'Ngày thứ trong năm'], `${full.slice(0, 4)}-${String(Math.round((day.getTime() - Date.UTC(day.getUTCFullYear(), 0, 1)) / 86_400_000) + 1).padStart(3, '0')}`]], note: /[zZ]$|[+-]\d{2}:?\d{2}$|^-?\d+$/.test(values.date.trim()) ? undefined : ['No offset was given, so the date is read in this device’s time zone.', 'Ngày không kèm múi giờ nên được hiểu theo múi giờ của thiết bị.'] };
  } },
  { id: 'relative-time-calculator', tick: true, fields: [{ id: 'date', kind: 'text', label: ['Date', 'Ngày'], hint: ['Most formats, or a Unix timestamp', 'Hầu hết định dạng, hoặc Unix timestamp'], example: '2027-01-01 00:00' }], run: (values, { locale, num }) => {
    const seconds = Math.trunc((parse(values.date) - Date.now()) / 1000), size = Math.abs(seconds), format = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
    const [unit, length] = units.find(([, length]) => size >= length) ?? units.at(-1)!;
    return { rows: [[['Relative time', 'Thời gian tương đối'], format.format(Math.trunc(seconds / length), unit)], [['Exactly', 'Chính xác'], `${num(Math.floor(size / 86_400))} d ${Math.floor(size / 3600) % 24} h ${Math.floor(size / 60) % 60} min ${size % 60} s`], [['Hours', 'Giờ'], num(size / 3600, 1)], [['Minutes', 'Phút'], num(size / 60, 0)], [['Seconds', 'Giây'], num(size)]] };
  } },
];
