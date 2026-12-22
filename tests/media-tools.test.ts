import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cut, encodeWav, faded, joined, measure, mixed, normalized, removed, resampled, reversed, seconds, shifted, silences, spectrum, stretched, toDecibels, withChannels, withoutSilence, type Sound } from '../src/shared/media/sound.ts';
import { formatTime, parsePart, parseTime } from '../src/shared/media/time.ts';
import { peaks } from '../src/tools/audio-inspector/modes.ts';
import { clampBpm, tappedBpm, tempoName } from '../src/tools/metronome/tempo.ts';
import { dial, dtmf, noise, noteName, tone } from '../src/tools/tone-generator/tones.ts';
import { ratio } from '../src/tools/video-inspector/modes.ts';
import { moments } from '../src/tools/video-to-images/frames.ts';

const rate = 44_100;
const sine = (pitch: number, length: number, volume = .5): Sound => ({ rate, channels: [Float32Array.from({ length: Math.round(length * rate) }, (_, index) => Math.sin(index / rate * pitch * 2 * Math.PI) * volume)] });
/** Pitch in the middle of a sound, from how often it crosses zero going up. */
function pitchOf(sound: Sound) {
  const data = sound.channels[0].slice(Math.floor(sound.channels[0].length * .2), Math.floor(sound.channels[0].length * .8)), ups: number[] = [];
  for (let index = 1; index < data.length; index++) if (data[index - 1] < 0 && data[index] >= 0) ups.push(index);
  return (ups.length - 1) / (ups[ups.length - 1] - ups[0]) * sound.rate;
}
const near = (actual: number, wanted: number, room: number, message?: string) => assert.ok(Math.abs(actual - wanted) <= room, `${message ?? ''} ${actual} is not within ${room} of ${wanted}`);

test('times are read and written the same way', () => {
  assert.deepEqual(['90', '1:30', '1:02:03.5', '0,5', ' '].map(parseTime), [90, 90, 3723.5, .5, undefined]);
  for (const text of ['1:2:3:4', 'x', '-1', '1:']) assert.throws(() => parseTime(text), text);
  assert.deepEqual([0, 65.25, 3723.5, 59.999].map(formatTime), ['0:00', '1:05.25', '1:02:03.5', '1:00']);
  assert.deepEqual(parsePart('1', '99', 10), { from: 1, to: 10 });
  assert.throws(() => parsePart('10', '', 10));
  assert.throws(() => parsePart('5', '4', 10));
});

test('cutting, joining, reversing and fading keep the right samples', () => {
  const sound: Sound = { rate: 10, channels: [Float32Array.from({ length: 20 }, (_, index) => index)] };
  assert.deepEqual([...cut(sound, .5, .8).channels[0]], [5, 6, 7]);
  assert.deepEqual([...removed(sound, .1, 1.8).channels[0]], [0, 18, 19]);
  assert.equal(reversed(sound).channels[0][0], 19);
  assert.equal(joined([sound, sound], .5).channels[0].length, 45);
  assert.equal(joined([sound, sound], -.5).channels[0].length, 35);
  // Two unrelated sounds keep an even loudness while they cross.
  const crossed = joined([sine(300, 1), sine(470, 1)], -.5), middle = measure(cut(crossed, .7, .8)).rms;
  near(middle, measure(sine(300, 1)).rms, .04);
  const soft = faded(sine(440, 1, 1), .5, .25).channels[0];
  assert.equal(soft[0], 0); near(Math.abs(soft[soft.length - 1]), 0, 1e-6); near(measure({ rate, channels: [soft.slice(rate * .55, rate * .7)] }).peak, 1, .01);
});

test('speed keeps the pitch, and pitch keeps the length', () => {
  const sound = sine(440, 2);
  for (const speed of [.5, 1.25, 2]) { const made = stretched(sound, speed); near(seconds(made), 2 / speed, .01); near(pitchOf(made), 440, 4, 'speed ' + speed); near(measure(cut(made, .2, seconds(made) - .2)).peak, .5, .06); }
  for (const steps of [-12, 7, 12]) { const made = shifted(sound, steps); near(seconds(made), 2, .02); near(pitchOf(made), 440 * 2 ** (steps / 12), 8, 'semitones ' + steps); }
  near(pitchOf(resampled(sound, rate, 2)), 880, 2);
  near(pitchOf(resampled(sound, 48_000)), 440, 1);
});

test('levels are brought to the target without clipping', () => {
  near(toDecibels(measure(normalized(sine(440, 1, .1), 'average', -16)).rms), -16, .01);
  near(toDecibels(measure(normalized(sine(440, 1, .1), 'peak', -1)).peak), -1, .01);
  assert.ok(measure(normalized(sine(440, 1, .1), 'average', 0)).peak <= .9901);
  assert.equal(normalized({ rate, channels: [new Float32Array(10)] }, 'peak', 0).channels[0][0], 0);
  const stereo: Sound = { rate, channels: [Float32Array.of(1), Float32Array.of(0)] };
  assert.equal(mixed(stereo).channels[0][0], .5);
  assert.equal(withChannels(mixed(stereo), 2).channels.length, 2);
});

test('silence is found and shortened', () => {
  const sound: Sound = joined([sine(440, 1), sine(440, 1)], 1), found = silences(sound, -40, .5);
  assert.equal(found.length, 1);
  near(found[0][0], 1, .02); near(found[0][1], 2, .02);
  near(seconds(withoutSilence(sound, found, .2)), 2.2, .03);
  assert.deepEqual(silences(sine(440, 1), -40, .1), []);
});

test('WAV files have a correct header in every depth', () => {
  for (const bits of [16, 24, 32] as const) {
    const file = encodeWav({ rate: 8000, channels: [Float32Array.of(1, -1), Float32Array.of(0, .5)] }, bits), view = new DataView(file.buffer);
    assert.equal(String.fromCharCode(...file.subarray(0, 4), ...file.subarray(8, 12)), 'RIFFWAVE');
    assert.equal(view.getUint32(24, true), 8000); assert.equal(view.getUint16(22, true), 2); assert.equal(view.getUint16(34, true), bits);
    assert.equal(view.getUint32(40, true), 4 * bits / 8); assert.equal(file.length, 44 + 4 * bits / 8);
  }
  assert.equal(new DataView(encodeWav({ rate, channels: [Float32Array.of(-1)] }).buffer).getInt16(44, true), -32_767);
});

test('the spectrum peaks at the pitch played', () => {
  const size = 2048, strength = spectrum(sine(1000, 1).channels[0].slice(0, size)), best = strength.indexOf(Math.max(...strength));
  near(best * rate / size, 1000, rate / size);
});

test('generated tones have the pitch and length asked for', () => {
  for (const shape of ['sine', 'square', 'triangle', 'sawtooth'] as const) { const made = { rate, channels: [tone(shape, 330, 1, .4)] }; near(pitchOf(made), 330, 1, shape); near(measure(made).peak, .4, .01, shape); }
  const sweep = { rate, channels: [tone('sine', 100, 2, .5, 1000)] };
  near(pitchOf(cut(sweep, 0, .1)), 120, 25); near(pitchOf(cut(sweep, 1.9, 2)), 975, 40);
  for (const kind of ['white', 'pink', 'brown'] as const) near(measure({ rate, channels: [noise(kind, .5, .3)] }).peak, .3, 1e-6, kind);
  assert.deepEqual(dtmf('5'), [770, 1336]); assert.deepEqual(dtmf('#'), [941, 1477]); assert.equal(dtmf('x'), undefined);
  near(seconds(dial('12', .2, .1, .5)), .6, .001);
  assert.deepEqual([440, 261.63, 450].map(noteName), ['A4', 'C4', 'A4 +39¢']);
});

test('tempo, picture times and shapes', () => {
  near(tappedBpm([0, 500, 1000])!, 120, 1e-9); assert.equal(tappedBpm([1]), undefined);
  assert.deepEqual([clampBpm(5), clampBpm(999), clampBpm(NaN)], [20, 400, 20]);
  assert.deepEqual([50, 120, 250].map(tempoName), ['Largo', 'Allegro', 'Prestissimo']);
  assert.deepEqual(moments(1, 3, .5), [1, 1.5, 2, 2.5]);
  assert.deepEqual([[1920, 1080], [1080, 1920], [1000, 1000], [854, 480], [1000, 300]].map(([w, h]) => ratio(w, h)), ['16:9', '9:16', '1:1', '16:9', '10:3']);
  assert.deepEqual(peaks(Float32Array.of(1, -1, .5, 0), 2), [[-1, 1], [0, .5]]);
});
