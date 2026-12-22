import { range, select } from '../../shared/image/fields.ts';
import { encodeWav, type Sound } from '../../shared/media/sound.ts';
import { InputError, type Field, type L, type Mode } from '../../shared/quick-tool/types.ts';
import { dial, dtmf, noise, noteName, rate, tone, type Wave } from './tones.ts';

const shape = select('shape', ['Wave', 'Dạng sóng'], [['sine', ['Sine', 'Sin']], ['square', ['Square', 'Vuông']], ['triangle', ['Triangle', 'Tam giác']], ['sawtooth', ['Sawtooth', 'Răng cưa']]]);
const pitch = (id: string, label: L, initial: string): Field => ({ id, kind: 'number', label, initial, min: 1, max: 20_000, step: 1, unit: 'Hz' });
const length = range('seconds', ['Length', 'Thời lượng'], 5, 1, 120, ['s', 'giây']), volume = range('volume', ['Volume', 'Âm lượng'], 40, 1, 100, '%');
const wav = (sound: Sound, name: string) => ({ blob: new Blob([encodeWav(sound)], { type: 'audio/wav' }), name: name + '.wav' });
const note: L = ['Start with the volume low, above all with headphones.', 'Hãy bắt đầu với âm lượng nhỏ, nhất là khi đeo tai nghe.'];
const loud = (values: Readonly<Record<string, string>>) => Number(values.volume) / 100, long = (values: Readonly<Record<string, string>>) => Number(values.seconds);

export const modes: readonly Mode[] = [
  { id: 'tone-generator', textless: true, fields: [pitch('frequency', ['Frequency', 'Tần số'], '440'), shape, length, volume], run: (values) => ({ sound: wav({ rate, channels: [tone(values.shape as Wave, Number(values.frequency), long(values), loud(values))] }, `tone-${values.frequency}hz`), rows: [[['Nearest note', 'Nốt gần nhất'], noteName(Number(values.frequency))]], note }) },
  { id: 'frequency-sweep-generator', textless: true, fields: [pitch('from', ['From', 'Từ'], '20'), pitch('to', ['To', 'Đến'], '20000'), select('curve', ['Slide', 'Kiểu quét'], [['log', ['Even by ear (log)', 'Đều theo tai nghe (log)']], ['linear', ['Even in hertz', 'Đều theo hertz']]]), shape, { ...length, initial: '10' }, volume], run: (values) => ({ sound: wav({ rate, channels: [tone(values.shape as Wave, Number(values.from), long(values), loud(values), Number(values.to), values.curve as 'log')] }, `sweep-${values.from}-${values.to}hz`), note }) },
  { id: 'noise-generator', textless: true, fields: [select('kind', ['Noise', 'Loại nhiễu'], [['white', ['White', 'Trắng']], ['pink', ['Pink', 'Hồng']], ['brown', ['Brown', 'Nâu']]]), { ...length, initial: '30' }, volume], run: (values) => ({ sound: wav({ rate, channels: [noise(values.kind as 'pink', long(values), loud(values))] }, values.kind + '-noise'), note }) },
  { id: 'binaural-beats-generator', textless: true, fields: [pitch('base', ['Base tone', 'Âm nền'], '200'), { id: 'beat', kind: 'number', label: ['Beat', 'Nhịp chênh'], initial: '10', min: .5, max: 40, unit: 'Hz' }, { ...length, initial: '60' }, volume], run: (values) => ({ sound: wav({ rate, channels: [tone('sine', Number(values.base), long(values), loud(values)), tone('sine', Number(values.base) + Number(values.beat), long(values), loud(values))] }, `binaural-${values.base}-${values.beat}hz`), rows: [[['Left ear', 'Tai trái'], values.base + ' Hz'], [['Right ear', 'Tai phải'], Number(values.base) + Number(values.beat) + ' Hz']], note: ['Use headphones: each ear needs its own tone. This is a sound effect, not a treatment.', 'Hãy đeo tai nghe vì mỗi tai cần một âm riêng. Đây là hiệu ứng âm thanh, không phải phương pháp điều trị.'] }) },
  { id: 'dtmf-tone-generator', textless: true, fields: [{ id: 'number', kind: 'text', label: ['Keys', 'Phím'], initial: '1234567890*#', hint: ['0-9, A-D, * and #', '0-9, A-D, * và #'] }, range('press', ['Key length', 'Độ dài phím'], 200, 50, 1000, 'ms', 10), range('pause', ['Pause', 'Khoảng nghỉ'], 100, 20, 1000, 'ms', 10), volume], run: (values) => {
    const keys = values.number.replace(/[\s().+-]/g, '').toUpperCase();
    if (keys.length > 100) throw new InputError('Use up to 100 keys.', 'Dùng tối đa 100 phím.');
    const wrong = [...keys].find((key) => !dtmf(key));
    if (wrong || !keys) throw new InputError(`“${wrong ?? ''}” is not a telephone key.`, `“${wrong ?? ''}” không phải phím điện thoại.`);
    return { sound: wav(dial(keys, Number(values.press) / 1000, Number(values.pause) / 1000, loud(values)), 'dtmf'), table: { head: [['Key', 'Phím'], ['Low', 'Thấp'], ['High', 'Cao']], rows: [...new Set(keys)].map((key) => [key, dtmf(key)![0] + ' Hz', dtmf(key)![1] + ' Hz']) } };
  } },
];
