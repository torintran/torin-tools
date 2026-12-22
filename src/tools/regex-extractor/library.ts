import type { L } from '../../shared/quick-tool/types.ts';

/** Practical patterns: good for finding and first checks, not a proof that a value is valid. */
export const library: readonly (readonly [name: L, pattern: string, example: string])[] = [
  [['Email address', 'Địa chỉ email'], String.raw`[\w.%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}`, 'ana@example.com'],
  [['Web link', 'Liên kết web'], String.raw`https?:\/\/[^\s<>"']+`, 'https://example.com/a?b=1'],
  [['Domain name', 'Tên miền'], String.raw`(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}`, 'shop.example.com'],
  ['IPv4', String.raw`\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|\b)){4}`, '192.168.1.10'],
  [['MAC address', 'Địa chỉ MAC'], String.raw`\b(?:[0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}\b`, '00:1A:2B:3C:4D:5E'],
  ['UUID', String.raw`\b[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}\b`, '3f2b8c1e-5d4a-4f6b-9c7d-1e2f3a4b5c6d'],
  [['ISO date', 'Ngày ISO'], String.raw`\b\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])\b`, '2026-12-22'],
  [['Date dd/mm/yyyy', 'Ngày dd/mm/yyyy'], String.raw`\b(?:0?[1-9]|[12]\d|3[01])\/(?:0?[1-9]|1[0-2])\/\d{4}\b`, '22/12/2026'],
  [['24-hour time', 'Giờ 24 giờ'], String.raw`\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b`, '18:45'],
  [['Vietnamese mobile number', 'Số di động Việt Nam'], String.raw`(?:\+84|0)(?:3|5|7|8|9)\d{8}\b`, '0912345678'],
  [['International phone (E.164)', 'Số điện thoại quốc tế (E.164)'], String.raw`\+[1-9]\d{6,14}\b`, '+15550100999'],
  [['Whole number', 'Số nguyên'], String.raw`-?\b\d+\b`, '-42'],
  [['Decimal number', 'Số thập phân'], String.raw`-?\d+(?:\.\d+)?`, '3.14'],
  [['Number with thousands commas', 'Số có dấu phẩy hàng nghìn'], String.raw`\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b`, '1,234,567.89'],
  [['Hex color', 'Mã màu hex'], String.raw`#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b`, '#103d35'],
  [['HTML tag', 'Thẻ HTML'], String.raw`<\/?[A-Za-z][^>]*>`, '<p class="a">'],
  ['Hashtag', String.raw`#[\p{L}\p{N}_]+`, '#launch'],
  [['Semantic version', 'Phiên bản SemVer'], String.raw`\bv?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?\b`, '1.4.2-beta.1'],
  [['URL slug', 'Slug URL'], String.raw`^[a-z0-9]+(?:-[a-z0-9]+)*$`, 'my-first-post'],
  [['Strong password (12+, mixed)', 'Mật khẩu mạnh (12+, đủ loại)'], String.raw`^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{12,}$`, 'Tea&Milk-2026!'],
  [['Repeated word', 'Từ lặp'], String.raw`(?<![\p{L}])(\p{L}+)\s+\1(?![\p{L}])`, 'the the'],
  [['Blank line', 'Dòng trống'], String.raw`^\s*$`, ''],
  [['Quoted text', 'Chữ trong dấu nháy'], String.raw`"(?:[^"\\]|\\.)*"`, '"hello"'],
];
