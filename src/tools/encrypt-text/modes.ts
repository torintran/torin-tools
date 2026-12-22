import { randomBytes } from '../../shared/secure-random.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { base64ToBytes, bytesToBase64 } from './bytes.ts';

/**
 * Message format, Base64 of: "TT1" · 16-byte salt · 12-byte IV · AES-256-GCM ciphertext with its tag.
 * The key comes from PBKDF2-HMAC-SHA-256 with 600,000 rounds (OWASP's minimum for that function).
 */
const magic = [84, 84, 49], rounds = 600_000;
async function deriveKey(password: string, salt: Uint8Array) {
  if (!globalThis.crypto?.subtle) throw new InputError('Encryption needs HTTPS or localhost.', 'Mã hóa cần HTTPS hoặc localhost.');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptBytes(data: Uint8Array, password: string) {
  const salt = randomBytes(16), iv = randomBytes(12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await deriveKey(password, salt), data as BufferSource));
  const result = new Uint8Array(31 + sealed.length);
  result.set(magic); result.set(salt, 3); result.set(iv, 19); result.set(sealed, 31);
  return result;
}
export async function decryptBytes(data: Uint8Array, password: string) {
  if (data.length < 47 || magic.some((byte, index) => data[index] !== byte)) throw new InputError('This was not encrypted with this tool, or part of it is missing.', 'Dữ liệu này không được mã hóa bằng công cụ này hoặc bị thiếu.');
  const key = await deriveKey(password, data.slice(3, 19));
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(19, 31) }, key, data.slice(31)));
  } catch {
    throw new InputError('Wrong password, or the text was changed.', 'Sai mật khẩu hoặc nội dung đã bị thay đổi.');
  }
}
const password = (initial?: string): Field => ({ id: 'password', kind: 'password', label: ['Password', 'Mật khẩu'], example: initial });
export const modes: readonly Mode[] = [
  { id: 'encrypt-text', fields: [password('correct horse battery'), { id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Type the secret message…', 'Gõ nội dung bí mật…'], example: ['Meet at 7 pm.', 'Gặp lúc 7 giờ tối.'] }], run: async (values) => ({ text: bytesToBase64(await encryptBytes(new TextEncoder().encode(values.text), values.password)), note: ['AES-256-GCM. Without the password nobody can read it, including us. Send the password another way.', 'AES-256-GCM. Không có mật khẩu thì không ai đọc được, kể cả chúng tôi. Hãy gửi mật khẩu qua kênh khác.'] }) },
  { id: 'decrypt-text', fields: [password('correct horse battery'), { id: 'sealed', kind: 'area', label: ['Encrypted text', 'Văn bản đã mã hóa'], example: 'VFQx9Dfy8lJRy8a8xQv6jhohtoWqrkAWywVlgHY/+483/EwX3Njechejt1bEIsh3Z5ZwqOBY/3aOJAA+', placeholder: 'VFQx…' }], run: async (values) => {
    let bytes: Uint8Array;
    try { bytes = base64ToBytes(values.sealed); } catch { throw new InputError('This is not Base64 text from the encrypt tool.', 'Đây không phải Base64 từ công cụ mã hóa.'); }
    return { text: new TextDecoder().decode(await decryptBytes(bytes, values.password)) };
  } },
];
