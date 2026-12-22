import type { Sound } from '../../shared/media/sound.ts';

export const rate = 44_100;
export type Wave = 'sine' | 'square' | 'triangle' | 'sawtooth';
/** Wave height for a place in its cycle, 0 to 1. */
export const wave: Record<Wave, (at: number) => number> = {
  sine: (at) => Math.sin(at * 2 * Math.PI), square: (at) => at % 1 < .5 ? 1 : -1, triangle: (at) => 1 - 4 * Math.abs((at + .25) % 1 - .5), sawtooth: (at) => 2 * ((at + .5) % 1) - 1,
};
/** A tone whose pitch may slide from `from` to `to`. Short fades at both ends stop clicks. */
export function tone(shape: Wave, from: number, seconds: number, volume: number, to = from, curve: 'linear' | 'log' = 'linear') {
  const length = Math.round(seconds * rate), data = new Float32Array(length), edge = Math.min(length / 2, rate * .008);
  let at = 0;
  for (let index = 0; index < length; index++) {
    data[index] = wave[shape](at) * volume * Math.min(1, index / edge, (length - 1 - index) / edge);
    const share = index / length;
    at += (curve === 'log' ? from * (to / from) ** share : from + (to - from) * share) / rate;
  }
  return data;
}
/** Noise with the same power everywhere (white), falling 3 dB an octave (pink) or 6 dB (brown). */
export function noise(kind: 'white' | 'pink' | 'brown', seconds: number, volume: number, random = Math.random) {
  const length = Math.round(seconds * rate), data = new Float32Array(length), kept = new Float32Array(7);
  let last = 0, peak = 1e-9;
  for (let index = 0; index < length; index++) {
    const white = random() * 2 - 1;
    if (kind === 'white') data[index] = white;
    else if (kind === 'brown') data[index] = last = (last + .02 * white) / 1.02;
    else {
      // Paul Kellet's filter for pink noise.
      [[.99886, .0555179], [.99332, .0750759], [.969, .153852], [.8665, .3104856], [.55, .5329522], [-.7616, -.016898]].forEach(([hold, take], stage) => { kept[stage] = hold * kept[stage] + take * white; });
      data[index] = kept[0] + kept[1] + kept[2] + kept[3] + kept[4] + kept[5] + kept[6] + white * .5362;
      kept[6] = white * .115926;
    }
    peak = Math.max(peak, Math.abs(data[index]));
  }
  return data.map((value) => value / peak * volume);
}
const rows = [697, 770, 852, 941], columns = [1209, 1336, 1477, 1633], keys = '123A456B789C*0#D';
/** The two pitches a telephone key makes. */
export const dtmf = (key: string) => { const index = keys.indexOf(key.toUpperCase()); return index < 0 || !key ? undefined : [rows[index >> 2], columns[index & 3]] as const; };
export function dial(number: string, press: number, pause: number, volume: number): Sound {
  const on = Math.round(press * rate), off = Math.round(pause * rate), data = new Float32Array(Math.max(1, [...number].length * (on + off)));
  [...number].forEach((key, index) => { const pair = dtmf(key); if (pair) for (const pitch of pair) tone('sine', pitch, press, volume / 2).forEach((value, at) => { data[index * (on + off) + at] += value; }); });
  return { rate, channels: [data] };
}
const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** Nearest piano note and how far off it is, such as `A4 +0¢`. */
export function noteName(frequency: number) {
  const exact = 69 + 12 * Math.log2(frequency / 440), note = Math.round(exact), cents = Math.round((exact - note) * 100);
  return `${names[(note % 12 + 12) % 12]}${Math.floor(note / 12) - 1}${cents ? ` ${cents > 0 ? '+' : '−'}${Math.abs(cents)}¢` : ''}`;
}
