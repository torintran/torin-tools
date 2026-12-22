import { hmac } from '@noble/hashes/hmac.js';
import { sha1 } from '@noble/hashes/legacy.js';
import { sha256, sha512 } from '@noble/hashes/sha2.js';
import { InputError } from '../../shared/quick-tool/types.ts';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function decodeSecret(secret: string) {
  const text = secret.toUpperCase().replace(/[\s=-]/g, ''), bytes: number[] = [];
  let bits = 0, value = 0;
  for (const char of text) {
    const at = alphabet.indexOf(char);
    if (at < 0) throw new InputError(`“${char}” is not a Base32 character.`, `“${char}” không phải ký tự Base32.`);
    value = value << 5 | at;
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push(value >>> bits & 255); value &= (1 << bits) - 1; }
  }
  if (!bytes.length) throw new InputError('The secret is too short.', 'Khóa bí mật quá ngắn.');
  return new Uint8Array(bytes);
}

/** RFC 6238 on top of RFC 4226's dynamic truncation. `time` is in seconds. */
export function totp(key: Uint8Array, time: number, { digits = 6, period = 30, algorithm = 'SHA1' } = {}) {
  const counter = new Uint8Array(8);
  new DataView(counter.buffer).setBigUint64(0, BigInt(Math.floor(time / period)));
  const mac = hmac({ SHA1: sha1, SHA256: sha256, SHA512: sha512 }[algorithm]!, key, counter), at = mac.at(-1)! & 15;
  const code = (mac[at] & 127) << 24 | mac[at + 1] << 16 | mac[at + 2] << 8 | mac[at + 3];
  return String(code % 10 ** digits).padStart(digits, '0');
}

/** An `otpauth://totp/…` link, or a bare Base32 secret with the chosen settings. */
export function readSecret(input: string, defaults: { digits: number; period: number; algorithm: string }) {
  if (!/^otpauth:/i.test(input.trim())) return { key: decodeSecret(input), ...defaults };
  const query = new URLSearchParams(input.trim().split('?')[1] ?? ''), algorithm = (query.get('algorithm') ?? 'SHA1').toUpperCase().replace('-', '');
  const digits = Number(query.get('digits') ?? 6), period = Number(query.get('period') ?? 30);
  if (!/^otpauth:\/\/totp\//i.test(input.trim()) || !['SHA1', 'SHA256', 'SHA512'].includes(algorithm) || !(digits >= 6 && digits <= 8) || !(period >= 1 && period <= 3600)) throw new InputError('This otpauth link is not supported.', 'Không hỗ trợ liên kết otpauth này.');
  return { key: decodeSecret(query.get('secret') ?? ''), digits, period, algorithm };
}
