import { encodeBytes } from '../../shared/base64-bytes.ts';
import { randomBytes, randomInt, shuffle } from '../../shared/secure-random.ts';

export const sets = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!#$%&*+-=?@^_~.,:;()[]{}<>/|',
} as const;
export type SetName = keyof typeof sets;
export const setNames = Object.keys(sets) as SetName[];
/** Characters that look alike in many fonts. */
export const ambiguous = 'Il1|O0o';
export const minLength = 4;
export const maxLength = 128;
export const maxCount = 100;

export type PasswordOptions = {
  length: number;
  include: Record<SetName, boolean>;
  symbols: string;
  excludeAmbiguous: boolean;
  requireEach: boolean;
};

export class PasswordError extends Error {
  constructor(readonly code: 'noSets' | 'tooShort' | 'length') {
    super(code);
  }
}

/** The character groups in use, each de-duplicated, after removing ambiguous characters if asked. */
export function activeGroups(options: PasswordOptions): string[] {
  const seen = new Set<string>();
  const groups: string[] = [];
  for (const name of setNames) {
    if (!options.include[name]) continue;
    const source = name === 'symbols' ? options.symbols : sets[name];
    let group = '';
    for (const char of Array.from(source)) {
      if (/\s/.test(char) || seen.has(char) || (options.excludeAmbiguous && ambiguous.includes(char))) continue;
      seen.add(char);
      group += char;
    }
    if (group) groups.push(group);
  }
  return groups;
}

export function passwordEntropy(options: PasswordOptions) {
  const pool = activeGroups(options).reduce((total, group) => total + Array.from(group).length, 0);
  return pool > 1 ? options.length * Math.log2(pool) : 0;
}

export function strength(bits: number): 'weak' | 'fair' | 'strong' | 'veryStrong' {
  return bits < 50 ? 'weak' : bits < 70 ? 'fair' : bits < 100 ? 'strong' : 'veryStrong';
}

export function generatePassword(options: PasswordOptions, crypto: Crypto = globalThis.crypto): string {
  if (!Number.isInteger(options.length) || options.length < minLength || options.length > maxLength) throw new PasswordError('length');
  const groups = activeGroups(options).map((group) => Array.from(group));
  if (!groups.length) throw new PasswordError('noSets');
  if (options.requireEach && groups.length > options.length) throw new PasswordError('tooShort');
  const pool = groups.flat();
  const chars: string[] = options.requireEach ? groups.map((group) => group[randomInt(group.length, crypto)]) : [];
  while (chars.length < options.length) chars.push(pool[randomInt(pool.length, crypto)]);
  return shuffle(chars, crypto).join('');
}

export type TokenFormat = 'hex' | 'base64url' | 'alphanumeric';
const alphanumeric = sets.upper + sets.lower + sets.digits;

/** Random secret for API keys and tokens: `size` bytes as hex/Base64url, or `size` characters [A-Za-z0-9]. */
export function generateToken(format: TokenFormat, size: number, crypto: Crypto = globalThis.crypto): string {
  if (format === 'alphanumeric') {
    let token = '';
    for (let index = 0; index < size; index++) token += alphanumeric[randomInt(alphanumeric.length, crypto)];
    return token;
  }
  const bytes = randomBytes(size, crypto);
  return format === 'hex'
    ? Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    : encodeBytes(bytes, 'url-safe');
}

export function tokenEntropy(format: TokenFormat, size: number) {
  return format === 'alphanumeric' ? size * Math.log2(62) : size * 8;
}
