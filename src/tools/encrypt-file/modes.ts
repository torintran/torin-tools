import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type Field } from '../../shared/quick-tool/types.ts';
import { decryptBytes, encryptBytes } from '../encrypt-text/modes.ts';

const magic = Uint8Array.of(84, 70, 49), password: Field = { id: 'password', kind: 'password', label: ['Password', 'Mật khẩu'] }, limit = 500_000_000;
/** The file name is sealed with the content: "TF1", its length in two bytes, the name, then the file. */
export function wrapFile(name: string, bytes: Uint8Array) {
  const title = new TextEncoder().encode(name).slice(0, 65_535), result = new Uint8Array(5 + title.length + bytes.length);
  result.set(magic); result[3] = title.length >> 8; result[4] = title.length & 255; result.set(title, 5); result.set(bytes, 5 + title.length);
  return result;
}
export function unwrapFile(bytes: Uint8Array) {
  if (magic.some((byte, index) => bytes[index] !== byte)) return { name: 'decrypted.txt', bytes };
  const end = 5 + (bytes[3] << 8 | bytes[4]);
  return { name: new TextDecoder().decode(bytes.subarray(5, end)).replace(/[\\/]/g, '-') || 'file', bytes: bytes.subarray(end) };
}
export const modes: readonly FileMode[] = [
  { id: 'encrypt-file', action: ['Encrypt', 'Mã hóa'], hint: ['Any file up to 500 MB. It never leaves your browser.', 'Tệp bất kỳ, tối đa 500 MB. Tệp không rời khỏi trình duyệt.'], fields: [password], async run([file], values) {
    if (file.size > limit) throw new InputError('Choose a file up to 500 MB.', 'Chọn tệp tối đa 500 MB.');
    return { files: [{ name: file.name + '.enc', blob: new Blob([await encryptBytes(wrapFile(file.name, new Uint8Array(await file.arrayBuffer())), values.password) as BlobPart]) }], note: ['AES-256-GCM with a key made from your password. If you forget the password, the file cannot be opened. Keep the original until you have tested the copy.', 'AES-256-GCM với khóa tạo từ mật khẩu. Quên mật khẩu thì không mở được tệp. Hãy giữ bản gốc đến khi đã thử mở bản mã hóa.'] };
  } },
  { id: 'decrypt-file', accept: '.enc', action: ['Decrypt', 'Giải mã'], hint: ['A .enc file made by the encrypt tool.', 'Tệp .enc tạo bằng công cụ mã hóa.'], fields: [password], async run([file], values) {
    const { name, bytes } = unwrapFile(await decryptBytes(new Uint8Array(await file.arrayBuffer()), values.password)), { detectType } = await import('../file-inspector/signatures.ts');
    return { files: [{ name, blob: new Blob([bytes as BlobPart], { type: detectType(bytes.subarray(0, 8192))?.[1] }) }] };
  } },
];
