/** Cryptographically secure random values with no modulo bias (rejection sampling). */
export function randomBytes(length: number, crypto: Crypto = globalThis.crypto): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let offset = 0; offset < length; offset += 65_536) crypto.getRandomValues(bytes.subarray(offset, offset + 65_536));
  return bytes;
}

/** Uniform integer in [0, max). `max` must be between 1 and 2^32. */
export function randomInt(max: number, crypto: Crypto = globalThis.crypto): number {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) throw new RangeError('max out of range');
  const limit = 2 ** 32 - (2 ** 32 % max);
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    if (buffer[0] < limit) return buffer[0] % max;
  }
}

/** Fisher–Yates shuffle in place with secure randomness. */
export function shuffle<T>(items: T[], crypto: Crypto = globalThis.crypto): T[] {
  for (let index = items.length - 1; index > 0; index--) {
    const other = randomInt(index + 1, crypto);
    [items[index], items[other]] = [items[other], items[index]];
  }
  return items;
}
