import { InputError, type Field, type L, type Mode, type Output } from '../../shared/quick-tool/types.ts';
import { makeQr, qrSvg, QrInputError } from '../qr-code-generator/qr.ts';

const text = (id: string, label: L, example?: L, more: Partial<Field> = {}): Field => ({ id, kind: 'text', label, example, ...more });
const optional = { optional: true };
function draw(content: string, name: string, more: Output = {}): Output {
  try {
    return { ...more, svg: { markup: qrSvg(makeQr(content, 'M'), { margin: 4, foreground: '#000000', background: '#ffffff', pixels: 296 }), name, alt: ['QR code', 'Mã QR'] }, text: content };
  } catch (error) {
    if (error instanceof QrInputError) throw new InputError('This is too long for a QR code.', 'Nội dung quá dài cho một mã QR.');
    throw error;
  }
}
/** WIFI: fields escape \ ; , : and " with a backslash. */
const wifi = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');
/** vCard and iCalendar text (RFC 6350 §3.4, RFC 5545 §3.3.11). */
const card = (value: string) => value.trim().replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const line = (name: string, value?: string) => value?.trim() ? [`${name}:${card(value)}`] : [];

export const modes: readonly Mode[] = [
  { id: 'wifi-qr-code-generator', fields: [text('ssid', ['Network name (SSID)', 'Tên mạng (SSID)'], 'Cafe Torin'), { id: 'password', kind: 'password', optional: true, label: ['Password', 'Mật khẩu'], example: 'tea-and-milk' }, { id: 'security', kind: 'select', label: ['Security', 'Bảo mật'], options: [['WPA', 'WPA / WPA2 / WPA3'], ['WEP', 'WEP'], ['nopass', ['None', 'Không có']]] }, { id: 'hidden', kind: 'check', label: ['Hidden network', 'Mạng ẩn'] }], run: (values) => {
    if (values.security !== 'nopass' && !values.password) throw new InputError('Enter the password, or set Security to None.', 'Hãy nhập mật khẩu, hoặc chọn Bảo mật là Không có.');
    return draw(`WIFI:T:${values.security};S:${wifi(values.ssid)};${values.security === 'nopass' ? '' : `P:${wifi(values.password)};`}${values.hidden === '1' ? 'H:true;' : ''};`, 'wifi-qr', { note: ['Phones join when they scan it. Anyone who sees the code can read the password.', 'Điện thoại quét là vào mạng. Ai nhìn thấy mã cũng đọc được mật khẩu.'] });
  } },
  { id: 'vcard-qr-code-generator', fields: [text('first', ['First name', 'Tên'], 'Ana'), text('last', ['Last name', 'Họ'], 'Tran', optional), text('phone', ['Phone', 'Điện thoại'], '+15550100999', optional), text('mail', 'Email', 'ana@example.com', optional), text('company', ['Company', 'Công ty'], ['Example Ltd', 'Công ty Ví Dụ'], optional), text('role', ['Job title', 'Chức danh'], ['Designer', 'Nhà thiết kế'], optional), text('site', ['Website', 'Trang web'], 'https://example.com', optional), text('address', ['Address', 'Địa chỉ'], undefined, optional)], run: (values) => draw(['BEGIN:VCARD', 'VERSION:3.0', `N:${card(values.last ?? '')};${card(values.first)};;;`, `FN:${card([values.first, values.last].filter(Boolean).join(' '))}`, ...line('ORG', values.company), ...line('TITLE', values.role), ...line('TEL;TYPE=CELL', values.phone), ...line('EMAIL', values.mail), ...(values.site?.trim() ? ['URL:' + values.site.trim()] : []), ...(values.address?.trim() ? [`ADR:;;${card(values.address)};;;;`] : []), 'END:VCARD'].join('\r\n'), 'vcard-qr') },
  { id: 'email-qr-code-generator', fields: [text('mail', ['To', 'Gửi tới'], 'hello@example.com'), text('subject', ['Subject', 'Tiêu đề'], ['Question', 'Câu hỏi'], optional), text('body', ['Message', 'Nội dung'], ['Hi, I would like to know…', 'Xin chào, tôi muốn hỏi…'], optional)], run: (values) => { const query = (['subject', 'body'] as const).filter((id) => values[id]?.trim()).map((id) => `${id}=${encodeURIComponent(values[id])}`).join('&'); return draw(`mailto:${values.mail.trim()}${query && '?' + query}`, 'email-qr'); } },
  { id: 'sms-qr-code-generator', fields: [text('phone', ['Phone', 'Điện thoại'], '+15550100999'), text('body', ['Message', 'Nội dung'], ['JOIN', 'DANGKY'], optional)], run: (values) => { const phone = values.phone.replace(/[\s().-]/g, ''); if (!/^\+?\d{3,15}$/.test(phone)) throw new InputError('Enter a phone number.', 'Hãy nhập số điện thoại.'); return draw(`SMSTO:${phone}:${values.body ?? ''}`, 'sms-qr'); } },
  { id: 'event-qr-code-generator', fields: [text('title', ['Event', 'Sự kiện'], ['Team dinner', 'Ăn tối cùng nhóm']), { id: 'start', kind: 'datetime-local', label: ['Starts', 'Bắt đầu'], example: '2026-12-31T18:30' }, { id: 'end', kind: 'datetime-local', label: ['Ends', 'Kết thúc'], example: '2026-12-31T21:00' }, text('place', ['Place', 'Địa điểm'], ['12 River Street', '12 đường Bờ Sông'], optional)], run: (values) => {
    if (values.end <= values.start) throw new InputError('The event must end after it starts.', 'Sự kiện phải kết thúc sau khi bắt đầu.');
    const time = (value: string) => value.replace(/[-:]/g, '').padEnd(15, '0');
    return draw(['BEGIN:VEVENT', 'SUMMARY:' + card(values.title), 'DTSTART:' + time(values.start), 'DTEND:' + time(values.end), ...line('LOCATION', values.place), 'END:VEVENT'].join('\r\n'), 'event-qr', { note: ['Times have no zone: each phone shows them as its own local time.', 'Giờ không kèm múi giờ: mỗi điện thoại hiểu theo giờ địa phương của nó.'] });
  } },
  { id: 'location-qr-code-generator', fields: [{ id: 'lat', kind: 'number', label: ['Latitude', 'Vĩ độ'], example: '16.4637', min: -90, max: 90 }, { id: 'lng', kind: 'number', label: ['Longitude', 'Kinh độ'], example: '107.5909', min: -180, max: 180 }], run: (values) => draw(`geo:${Number(values.lat)},${Number(values.lng)}`, 'location-qr') },
];
