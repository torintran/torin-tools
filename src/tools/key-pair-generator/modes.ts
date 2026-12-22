import type { Field, L, Mode, Output } from '../../shared/quick-tool/types.ts';
import { bytesToBase64 } from '../encrypt-text/bytes.ts';
import { makeKeys, toPem, toSsh } from './keys.ts';

const rsa = [['rsa2048', 'RSA 2048'], ['rsa3072', 'RSA 3072'], ['rsa4096', 'RSA 4096']] as const;
const kind = (options: Field['options']): Field => ({ id: 'kind', kind: 'select', label: ['Key type', 'Loại khóa'], options });
const note: L = ['The private key exists only on this page. Save it somewhere safe and never share it.', 'Khóa riêng chỉ có trên trang này. Hãy lưu ở nơi an toàn và không chia sẻ.'];
const pair = async (type: string): Promise<Output> => {
  const { privatePem, publicPem } = await toPem(await makeKeys(type));
  return { text: privatePem + '\n' + publicPem, note, file: { name: 'key-pair.pem', type: 'application/x-pem-file' } };
};
export const modes: readonly Mode[] = [
  { id: 'key-pair-generator', generate: true, fields: [kind([['ed25519', 'Ed25519'], ['P-256', 'ECDSA P-256'], ['P-384', 'ECDSA P-384'], ['P-521', 'ECDSA P-521'], ...rsa])], run: (values) => pair(values.kind) },
  { id: 'rsa-key-generator', generate: true, fields: [kind(rsa)], run: (values) => pair(values.kind) },
  { id: 'ssh-key-generator', generate: true, fields: [kind([['ed25519', ['Ed25519 (recommended)', 'Ed25519 (khuyên dùng)']], rsa[1], rsa[2]]), { id: 'comment', kind: 'text', optional: true, label: ['Comment', 'Ghi chú'], placeholder: 'me@laptop' }], run: async (values) => {
    const { publicLine, privateFile, blob } = await toSsh(await makeKeys(values.kind), values.comment ?? '');
    const digest = bytesToBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', blob as BufferSource))).replace(/=+$/, '');
    const name = values.kind === 'ed25519' ? 'id_ed25519' : 'id_rsa';
    return { text: privateFile, file: { name, type: 'application/octet-stream' }, rows: [[['Public key', 'Khóa công khai'], publicLine], [['Fingerprint', 'Dấu vân tay'], 'SHA256:' + digest]], note: [`Output is the private key, without a passphrase. Save it as ~/.ssh/${name}, then run chmod 600 and ssh-keygen -p to add one.`, `Đầu ra là khóa riêng, chưa có mật khẩu. Lưu thành ~/.ssh/${name}, chạy chmod 600 rồi ssh-keygen -p để đặt mật khẩu.`] };
  } },
];
