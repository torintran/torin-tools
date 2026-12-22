import type { Mode } from '../../shared/quick-tool/types.ts';
import { readSecret, totp } from './totp.ts';

export const modes: readonly Mode[] = [{ id: 'totp-generator', tick: true, fields: [
  { id: 'secret', kind: 'text', label: ['Secret key or otpauth:// link', 'Khóa bí mật hoặc liên kết otpauth://'], example: 'JBSWY3DPEHPK3PXP' },
  { id: 'digits', kind: 'select', label: ['Digits', 'Số chữ số'], options: [['6', '6'], ['7', '7'], ['8', '8']] }, { id: 'period', kind: 'number', label: ['Period', 'Chu kỳ'], unit: ['s', 'giây'], initial: '30', min: 1, max: 3600 },
  { id: 'algorithm', kind: 'select', label: ['Algorithm', 'Thuật toán'], options: [['SHA1', 'SHA-1'], ['SHA256', 'SHA-256'], ['SHA512', 'SHA-512']] }],
run: (values) => {
  const { key, ...options } = readSecret(values.secret, { digits: Number(values.digits), period: Math.floor(Number(values.period)), algorithm: values.algorithm }), now = Date.now() / 1000;
  return { rows: [[['Current code', 'Mã hiện tại'], totp(key, now, options)], [['Changes in', 'Đổi sau'], `${options.period - Math.floor(now % options.period)} s`], [['Next code', 'Mã kế tiếp'], totp(key, now + options.period, options)]], note: ['For testing your own 2FA setup. Codes depend on this device’s clock.', 'Dùng để thử thiết lập 2FA của bạn. Mã phụ thuộc đồng hồ của thiết bị.'] };
} }];
