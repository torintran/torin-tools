import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, range, select } from '../../shared/image/fields.ts';
import { soundMode } from '../../shared/media/audio-mode.ts';
import { gain, measure, mixed, normalized, resampled, shifted, stretched, withChannels } from '../../shared/media/sound.ts';
import { InputError } from '../../shared/quick-tool/types.ts';

export const modes: readonly FileMode[] = [
  soundMode('volume-changer', '-volume', ['Apply', 'Áp dụng'], [range('percent', ['Volume', 'Âm lượng'], 150, 0, 500, '%', 5), check('safe', ['Keep it from distorting', 'Tránh bị rè'], true)], (sound, values) => {
    const factor = Number(values.percent) / 100, { peak } = measure(sound);
    return gain(sound, values.safe === '1' && peak ? Math.min(factor, Math.max(1, .99 / peak)) : factor);
  }),
  soundMode('normalize-audio', '-normalized', ['Normalize', 'Cân âm lượng'], [select('by', ['Match', 'Theo'], [['average', ['Average loudness', 'Độ to trung bình']], ['peak', ['Loudest moment', 'Đỉnh âm']]]), range('target', ['Level', 'Mức'], -16, -40, 0, 'dB')], (sound, values) => normalized(sound, values.by as 'peak' | 'average', Number(values.target))),
  soundMode('audio-speed-changer', '-speed', ['Apply', 'Áp dụng'], [range('speed', ['Speed', 'Tốc độ'], 1.25, .25, 4, '×', .05), check('pitch', ['Keep the pitch', 'Giữ cao độ'], true)], (sound, values) => values.pitch === '1' ? stretched(sound, Number(values.speed)) : resampled(sound, sound.rate, Number(values.speed))),
  soundMode('audio-pitch-changer', '-pitch', ['Apply', 'Áp dụng'], [range('semitones', ['Semitones', 'Số bán cung'], 2, -12, 12)], (sound, values) => shifted(sound, Number(values.semitones))),
  soundMode('stereo-to-mono', '-mono', ['Convert', 'Chuyển đổi'], [select('from', ['Use', 'Dùng'], [['mix', ['Both sides mixed', 'Trộn hai bên']], ['left', ['Left side', 'Bên trái']], ['right', ['Right side', 'Bên phải']], ['stereo', ['Make mono into stereo', 'Mono thành stereo']]])], (sound, values) => values.from === 'stereo' ? withChannels(sound, 2) : values.from === 'mix' ? mixed(sound) : { rate: sound.rate, channels: [sound.channels[values.from === 'left' ? 0 : Math.min(1, sound.channels.length - 1)]] }),
  soundMode('swap-audio-channels', '-swapped', ['Apply', 'Áp dụng'], [range('balance', ['Balance, left to right', 'Cân bằng, trái sang phải'], 0, -100, 100), check('swap', ['Swap left and right', 'Đổi trái và phải'], true)], (sound, values) => {
    if (sound.channels.length < 2) throw new InputError('This sound is mono, so both sides are the same.', 'Âm thanh này là mono nên hai bên giống nhau.');
    const [left, right] = values.swap === '1' ? [sound.channels[1], sound.channels[0]] : sound.channels, balance = Number(values.balance) / 100, side = (data: Float32Array, factor: number) => gain({ rate: sound.rate, channels: [data] }, factor).channels[0];
    return { rate: sound.rate, channels: [side(left, Math.min(1, 1 - balance)), side(right, Math.min(1, 1 + balance))] };
  }),
];
