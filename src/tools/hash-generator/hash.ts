import { hmac } from '@noble/hashes/hmac.js';
import { md5, sha1 } from '@noble/hashes/legacy.js';
import { sha224, sha256, sha384, sha512 } from '@noble/hashes/sha2.js';
import { sha3_256, sha3_512 } from '@noble/hashes/sha3.js';
import { bytesFromBase64, encodeBytes } from '../../shared/base64-bytes.ts';

/**
 * Message digests (RFC 1321 MD5, FIPS 180-4 SHA-1/SHA-2, FIPS 202 SHA-3) and HMAC (RFC 2104).
 * Uses the audited @noble/hashes implementations so files can be hashed in chunks.
 */
export const algorithms = {
  md5: { label: 'MD5', hash: md5, legacy: true },
  sha1: { label: 'SHA-1', hash: sha1, legacy: true },
  sha224: { label: 'SHA-224', hash: sha224, legacy: false },
  sha256: { label: 'SHA-256', hash: sha256, legacy: false },
  sha384: { label: 'SHA-384', hash: sha384, legacy: false },
  sha512: { label: 'SHA-512', hash: sha512, legacy: false },
  'sha3-256': { label: 'SHA3-256', hash: sha3_256, legacy: false },
  'sha3-512': { label: 'SHA3-512', hash: sha3_512, legacy: false },
} as const;
export type Algorithm = keyof typeof algorithms;
export const algorithmIds = Object.keys(algorithms) as Algorithm[];

export type InputEncoding = 'text' | 'hex' | 'base64';
export type OutputFormat = 'hex' | 'HEX' | 'base64';

export class HashInputError extends Error {
  constructor(readonly code: 'hex' | 'base64', readonly field: 'input' | 'key') {
    super(code);
  }
}

export function decodeInput(value: string, encoding: InputEncoding, field: 'input' | 'key' = 'input'): Uint8Array {
  if (encoding === 'text') return new TextEncoder().encode(value);
  const compact = value.replace(/\s+/g, '');
  if (encoding === 'hex') {
    const hex = compact.replace(/^0x/i, '');
    if (hex.length % 2 || !/^[0-9a-f]*$/i.test(hex)) throw new HashInputError('hex', field);
    const bytes = new Uint8Array(hex.length / 2);
    for (let index = 0; index < bytes.length; index++) bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    return bytes;
  }
  try {
    const standard = compact.replace(/-/g, '+').replace(/_/g, '/');
    return bytesFromBase64(standard.length % 4 ? standard.padEnd(standard.length + 4 - standard.length % 4, '=') : standard);
  } catch {
    throw new HashInputError('base64', field);
  }
}

export function formatDigest(bytes: Uint8Array, format: OutputFormat) {
  if (format === 'base64') return encodeBytes(bytes);
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return format === 'HEX' ? hex.toUpperCase() : hex;
}

type Hasher = { update(data: Uint8Array): unknown; digest(): Uint8Array };

function createHasher(id: Algorithm, key?: Uint8Array): Hasher {
  const { hash } = algorithms[id];
  return key ? hmac.create(hash, key) : hash.create();
}


/** All selected digests of one byte string. `key` switches to HMAC. */
export function hashAll(data: Uint8Array, ids: readonly Algorithm[], key?: Uint8Array): Map<Algorithm, Uint8Array> {
  return new Map(ids.map((id) => {
    const hasher = createHasher(id, key);
    hasher.update(data);
    return [id, hasher.digest()];
  }));
}

export const fileChunkSize = 4 * 1024 * 1024;

/** Hash a file in 4 MiB chunks, yielding between chunks so the page stays responsive. */
export async function hashFile(file: Blob, ids: readonly Algorithm[], key: Uint8Array | undefined,
  onProgress: (done: number) => void, signal: AbortSignal): Promise<Map<Algorithm, Uint8Array>> {
  const hashers = ids.map((id) => [id, createHasher(id, key)] as const);
  for (let offset = 0; offset < file.size; offset += fileChunkSize) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const chunk = new Uint8Array(await file.slice(offset, offset + fileChunkSize).arrayBuffer());
    for (const [, hasher] of hashers) hasher.update(chunk);
    onProgress(Math.min(offset + chunk.length, file.size));
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  return new Map(hashers.map(([id, hasher]) => [id, hasher.digest()]));
}

/** Normalised form of a pasted checksum for comparison: hex (any case, optional `0x`, spaces) or Base64. */
export function matchesExpected(expected: string, digestBytes: Uint8Array): boolean {
  const value = expected.trim().replace(/\s+/g, '');
  if (!value) return false;
  const hex = formatDigest(digestBytes, 'hex');
  if (value.replace(/^0x/i, '').toLowerCase() === hex) return true;
  const base64 = formatDigest(digestBytes, 'base64');
  return value === base64 || value === base64.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}
