import { randomBytes } from '../../shared/secure-random.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { base64ToBytes, bytesToBase64 } from '../encrypt-text/bytes.ts';

const wrap = (text: string, width: number) => text.replace(new RegExp(`(.{${width}})(?=.)`, 'g'), '$1\n');
const pem = (label: string, bytes: Uint8Array, width = 64) => `-----BEGIN ${label}-----\n${wrap(bytesToBase64(bytes), width)}\n-----END ${label}-----\n`;
const fromUrl = (text: string) => base64ToBytes(text.replaceAll('-', '+').replaceAll('_', '/').padEnd(Math.ceil(text.length / 4) * 4, '='));

const algorithms: Record<string, { params: RsaHashedKeyGenParams | EcKeyGenParams | { name: string }; uses: KeyUsage[] }> = {
  ed25519: { params: { name: 'Ed25519' }, uses: ['sign', 'verify'] },
  ...Object.fromEntries(['P-256', 'P-384', 'P-521'].map((namedCurve) => [namedCurve, { params: { name: 'ECDSA', namedCurve }, uses: ['sign', 'verify'] as KeyUsage[] }])),
  ...Object.fromEntries([2048, 3072, 4096].map((modulusLength) => ['rsa' + modulusLength, { params: { name: 'RSASSA-PKCS1-v1_5', modulusLength, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, uses: ['sign', 'verify'] as KeyUsage[] }])),
};
export async function makeKeys(kind: string) {
  if (!globalThis.crypto?.subtle) throw new InputError('Key generation needs HTTPS or localhost.', 'Tạo khóa cần HTTPS hoặc localhost.');
  const { params, uses } = algorithms[kind];
  try {
    return await crypto.subtle.generateKey(params, true, uses) as CryptoKeyPair;
  } catch {
    throw new InputError('This browser cannot make this kind of key. Try RSA.', 'Trình duyệt này không tạo được loại khóa này. Hãy thử RSA.');
  }
}
export async function toPem({ privateKey, publicKey }: CryptoKeyPair) {
  const [secret, open] = await Promise.all([crypto.subtle.exportKey('pkcs8', privateKey), crypto.subtle.exportKey('spki', publicKey)]);
  return { privatePem: pem('PRIVATE KEY', new Uint8Array(secret)), publicPem: pem('PUBLIC KEY', new Uint8Array(open)) };
}

const join = (...parts: Uint8Array[]) => { const all = new Uint8Array(parts.reduce((total, part) => total + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };
const u32 = (value: number) => new Uint8Array([value >>> 24, value >>> 16 & 255, value >>> 8 & 255, value & 255]);
const field = (value: Uint8Array | string) => { const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value; return join(u32(bytes.length), bytes); };
/** SSH mpint: a leading zero keeps a high first bit from reading as a negative number (RFC 4251 §5). */
const mpint = (bytes: Uint8Array) => field(bytes[0] & 128 ? join(new Uint8Array([0]), bytes) : bytes);

/** OpenSSH public line, and a private file in OpenSSH's own format (Ed25519) or PKCS #8 (RSA). */
export async function toSsh(pair: CryptoKeyPair, comment: string) {
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey), label = comment.replace(/[\r\n]+/g, ' ').trim();
  if (jwk.kty === 'RSA') {
    const blob = join(field('ssh-rsa'), mpint(fromUrl(jwk.e!)), mpint(fromUrl(jwk.n!)));
    return { publicLine: `ssh-rsa ${bytesToBase64(blob)}${label && ' ' + label}`, privateFile: (await toPem(pair)).privatePem, blob };
  }
  const open = fromUrl(jwk.x!), blob = join(field('ssh-ed25519'), field(open)), check = randomBytes(4);
  let secret = join(check, check, field('ssh-ed25519'), field(open), field(join(fromUrl(jwk.d!), open)), field(label));
  for (let pad = 1; secret.length % 8; pad++) secret = join(secret, new Uint8Array([pad]));
  const file = join(new TextEncoder().encode('openssh-key-v1\0'), field('none'), field('none'), field(''), u32(1), field(blob), field(secret));
  return { publicLine: `ssh-ed25519 ${bytesToBase64(blob)}${label && ' ' + label}`, privateFile: pem('OPENSSH PRIVATE KEY', file, 70), blob };
}
