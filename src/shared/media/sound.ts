/** Audio as numbers from -1 to 1, one list for each channel. Everything here is plain arithmetic, so it runs in tests too. */
export type Sound = { rate: number; channels: Float32Array[] };

export const seconds = ({ rate, channels }: Sound) => channels[0].length / rate;
const each = (sound: Sound, change: (data: Float32Array, channel: number) => Float32Array): Sound => ({ rate: sound.rate, channels: sound.channels.map(change) });

export const cut = (sound: Sound, from: number, to: number) => each(sound, (data) => data.slice(Math.round(from * sound.rate), Math.round(to * sound.rate)));
export const gain = (sound: Sound, factor: number) => each(sound, (data) => data.map((value) => value * factor));
export const reversed = (sound: Sound) => each(sound, (data) => data.slice().reverse());
export const fromDecibels = (value: number) => 10 ** (value / 20);
export const toDecibels = (value: number) => 20 * Math.log10(value);

/** Sound with a part taken out. */
export function removed(sound: Sound, from: number, to: number) {
  const start = Math.round(from * sound.rate), end = Math.round(to * sound.rate);
  return each(sound, (data) => { const result = new Float32Array(data.length - (end - start)); result.set(data.subarray(0, start)); result.set(data.subarray(end), start); return result; });
}
/** Fades with a curve that sounds even: the square of a straight line would dip, a sine does not. */
export function faded(sound: Sound, fadeIn: number, fadeOut: number) {
  const length = sound.channels[0].length, first = Math.min(length, Math.round(fadeIn * sound.rate)), last = Math.min(length, Math.round(fadeOut * sound.rate));
  return each(sound, (data) => data.map((value, index) => value * (index < first ? Math.sin(index / first * Math.PI / 2) : 1) * (index >= length - last ? Math.sin((length - 1 - index) / last * Math.PI / 2) : 1)));
}
export function measure(sound: Sound) {
  let peak = 0, sum = 0, clipped = 0, count = 0;
  for (const data of sound.channels) for (const value of data) { const size = Math.abs(value); if (size > peak) peak = size; if (size >= .9999) clipped++; sum += value * value; count++; }
  return { peak, rms: Math.sqrt(sum / Math.max(1, count)), clipped };
}
/** Raises or lowers everything so the loudest moment, or the average, reaches `decibels`. Never clips. */
export function normalized(sound: Sound, by: 'peak' | 'average', decibels: number) {
  const { peak, rms } = measure(sound), level = by === 'peak' ? peak : rms;
  return level ? gain(sound, Math.min(fromDecibels(decibels) / level, by === 'peak' ? Infinity : .99 / peak)) : sound;
}
export function mixed({ rate, channels }: Sound): Sound {
  if (channels.length === 1) return { rate, channels };
  return { rate, channels: [channels[0].map((_, index) => channels.reduce((sum, data) => sum + data[index], 0) / channels.length)] };
}
/** Exactly `count` channels: one is copied to both sides, more are mixed or left out. */
export function withChannels(sound: Sound, count: number): Sound {
  if (sound.channels.length === count) return sound;
  if (count === 1) return mixed(sound);
  return { rate: sound.rate, channels: Array.from({ length: count }, (_, index) => sound.channels[index % sound.channels.length]) };
}
/** Another sample rate, by linear interpolation. `speed` plays it faster, which also raises the pitch. */
export function resampled(sound: Sound, rate: number, speed = 1): Sound {
  const step = sound.rate / rate * speed;
  if (step === 1) return sound;
  const length = Math.max(1, Math.floor(sound.channels[0].length / step));
  // Averaging what one output sample covers keeps high notes from folding back when going down.
  const width = Math.max(1, Math.round(step));
  return { rate, channels: sound.channels.map((data) => {
    const result = new Float32Array(length);
    for (let index = 0; index < length; index++) {
      const at = index * step, left = Math.floor(at), share = at - left;
      if (width === 1) { result[index] = data[left] * (1 - share) + (data[left + 1] ?? data[left]) * share; continue; }
      let sum = 0;
      for (let offset = 0; offset < width; offset++) sum += data[Math.min(data.length - 1, left + offset)];
      result[index] = sum / width;
    }
    return result;
  }) };
}
/**
 * Plays faster or slower at the same pitch (WSOLA): short pieces are laid over each other, each one taken
 * from the nearby place where it lines up best with the piece before it.
 */
export function stretched(sound: Sound, speed: number): Sound {
  if (speed === 1) return sound;
  const { rate, channels } = sound, guide = mixed(sound).channels[0], size = Math.round(rate * .05) & ~1, hop = size / 2, reach = Math.round(rate * .012), length = Math.max(1, Math.round(guide.length / speed));
  const result = channels.map(() => new Float32Array(length + size)), fade = Float32Array.from({ length: hop }, (_, index) => .5 - .5 * Math.cos(Math.PI * (index + .5) / hop));
  let previous = 0;
  for (let to = 0; to < length; to += hop) {
    let from = Math.round(to * speed);
    if (to) {
      const wanted = previous + hop;
      let best = -Infinity, chosen = from;
      for (let shift = -reach; shift <= reach; shift += 4) {
        const start = from + shift;
        if (start < 0) continue;
        let match = 0, energy = 1e-9;
        for (let index = 0; index < hop; index += 6) { const value = guide[start + index] ?? 0; match += value * (guide[wanted + index] ?? 0); energy += value * value; }
        const score = match / Math.sqrt(energy);
        if (score > best) { best = score; chosen = start; }
      }
      from = chosen;
    }
    channels.forEach((data, channel) => {
      const target = result[channel];
      for (let index = 0; index < hop; index++) {
        target[to + index] = to ? target[to + index] * (1 - fade[index]) + (data[from + index] ?? 0) * fade[index] : data[from + index] ?? 0;
        target[to + hop + index] = data[from + hop + index] ?? 0;
      }
    });
    previous = from;
  }
  return { rate, channels: result.map((data) => data.slice(0, length)) };
}
/** Another pitch at the same length. */
export const shifted = (sound: Sound, semitones: number) => { const ratio = 2 ** (semitones / 12); return resampled(stretched(sound, 1 / ratio), sound.rate, ratio); };

/** Quiet stretches of at least `shortest` seconds, as [start, end] in seconds. */
export function silences(sound: Sound, threshold: number, shortest: number): [number, number][] {
  const step = Math.max(1, Math.round(sound.rate * .01)), length = sound.channels[0].length, limit = fromDecibels(threshold), found: [number, number][] = [];
  let start = -1;
  for (let at = 0; at <= length; at += step) {
    let quiet = at < length;
    for (let index = at; quiet && index < Math.min(length, at + step); index++) for (const data of sound.channels) if (Math.abs(data[index]) > limit) { quiet = false; break; }
    if (quiet) { if (start < 0) start = at; } else if (start >= 0) { if ((at - start) / sound.rate >= shortest) found.push([start / sound.rate, Math.min(at, length) / sound.rate]); start = -1; }
  }
  if (start >= 0 && (length - start) / sound.rate >= shortest) found.push([start / sound.rate, length / sound.rate]);
  return found;
}
/** Shortens every silence to `keep` seconds, taking from its middle. */
export function withoutSilence(sound: Sound, found: readonly (readonly [number, number])[], keep: number) {
  const parts: [number, number][] = [];
  let from = 0;
  for (const [start, end] of found) { const half = Math.min(keep, end - start) / 2; parts.push([from, Math.round((start + half) * sound.rate)]); from = Math.round((end - half) * sound.rate); }
  parts.push([from, sound.channels[0].length]);
  return each(sound, (data) => { const result = new Float32Array(parts.reduce((sum, [a, b]) => sum + Math.max(0, b - a), 0)); let at = 0; for (const [a, b] of parts) if (b > a) { result.set(data.subarray(a, b), at); at += b - a; } return result; });
}
/** One after the other. `gap` in seconds; below zero the sounds cross-fade for that long. */
export function joined(sounds: readonly Sound[], gap: number): Sound {
  const rate = Math.max(...sounds.map((sound) => sound.rate)), count = Math.max(...sounds.map(({ channels }) => channels.length)), space = Math.round(gap * rate);
  const parts = sounds.map((sound) => withChannels(resampled(sound, rate), count)), overlaps = parts.slice(1).map((part, index) => gap < 0 ? -Math.min(-space, part.channels[0].length >> 1, parts[index].channels[0].length >> 1) : space);
  const length = parts.reduce((sum, { channels }) => sum + channels[0].length, 0) + overlaps.reduce((sum, value) => sum + value, 0), channels = Array.from({ length: count }, () => new Float32Array(length));
  let at = 0;
  parts.forEach((part, index) => {
    const before = index ? Math.max(0, -overlaps[index - 1]) : 0, after = index < overlaps.length ? Math.max(0, -overlaps[index]) : 0, size = part.channels[0].length;
    part.channels.forEach((data, channel) => { for (let sample = 0; sample < size; sample++) channels[channel][at + sample] += data[sample] * (sample < before ? Math.sin(sample / before * Math.PI / 2) : 1) * (sample >= size - after ? Math.sin((size - sample) / after * Math.PI / 2) : 1); });
    at += size + (overlaps[index] ?? 0);
  });
  return { rate, channels };
}
/** WAV file with 16, 24 or 32 (float) bits. */
export function encodeWav({ rate, channels }: Sound, bits: 16 | 24 | 32 = 16) {
  const count = channels.length, length = channels[0].length, bytes = bits / 8, size = length * count * bytes, view = new DataView(new ArrayBuffer(44 + size)), text = (at: number, value: string) => { for (let index = 0; index < value.length; index++) view.setUint8(at + index, value.charCodeAt(index)); };
  text(0, 'RIFF'); view.setUint32(4, 36 + size, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true); view.setUint16(20, bits === 32 ? 3 : 1, true); view.setUint16(22, count, true); view.setUint32(24, rate, true); view.setUint32(28, rate * count * bytes, true); view.setUint16(32, count * bytes, true); view.setUint16(34, bits, true); text(36, 'data'); view.setUint32(40, size, true);
  let at = 44;
  for (let index = 0; index < length; index++) for (const data of channels) {
    const value = Math.max(-1, Math.min(1, data[index]));
    if (bits === 32) view.setFloat32(at, data[index], true);
    else if (bits === 16) view.setInt16(at, Math.round(value * 32767), true);
    else { const whole = Math.round(value * 8388607); view.setUint8(at, whole & 255); view.setInt16(at + 1, whole >> 8, true); }
    at += bytes;
  }
  return new Uint8Array(view.buffer);
}
/** Strength of `size / 2` pitches in a piece of sound, in place. `real` must hold a power of two samples. */
export function spectrum(real: Float32Array) {
  const size = real.length, imaginary = new Float32Array(size);
  for (let index = 1, target = 0; index < size; index++) { let bit = size >> 1; for (; target & bit; bit >>= 1) target ^= bit; target ^= bit; if (index < target) [real[index], real[target]] = [real[target], real[index]]; }
  for (let block = 2; block <= size; block *= 2) {
    const turn = -2 * Math.PI / block;
    for (let offset = 0; offset < block / 2; offset++) {
      const cos = Math.cos(turn * offset), sin = Math.sin(turn * offset);
      for (let start = offset; start < size; start += block) {
        const other = start + block / 2, a = real[other] * cos - imaginary[other] * sin, b = real[other] * sin + imaginary[other] * cos;
        real[other] = real[start] - a; imaginary[other] = imaginary[start] - b; real[start] += a; imaginary[start] += b;
      }
    }
  }
  return Float32Array.from({ length: size / 2 }, (_, index) => Math.hypot(real[index], imaginary[index]) * 2 / size);
}
