import type { FileMode } from '../../shared/file-tool/types.ts';
import { range, select } from '../../shared/image/fields.ts';
import { each, stem } from '../../shared/image/files.ts';
import { bitrate, savedSound, saveAs, soundHint, soundMode } from '../../shared/media/audio-mode.ts';
import { mediaTypes, readSound } from '../../shared/media/media.ts';
import { cut, faded, joined, removed, reversed, seconds, silences, withoutSilence } from '../../shared/media/sound.ts';
import { formatTime, parsePart } from '../../shared/media/time.ts';
import { InputError, type Field, type L } from '../../shared/quick-tool/types.ts';

const time = (id: 'start' | 'end', label: L, placeholder: L): Field => ({ id, kind: 'text', label, placeholder, optional: true });
const fades = [range('in', ['Fade in', 'Tăng dần'], 0, 0, 15, ['s', 'giây'], .5), range('out', ['Fade out', 'Giảm dần'], 0, 0, 15, ['s', 'giây'], .5)];
export const modes: readonly FileMode[] = [
  soundMode('audio-trimmer', '-cut', ['Trim', 'Cắt'], [time('start', ['Start', 'Bắt đầu'], '0:00'), time('end', ['End', 'Kết thúc'], ['End of file', 'Cuối tệp']), select('how', ['Do what', 'Thao tác'], [['keep', ['Keep this part', 'Giữ phần này']], ['remove', ['Remove this part', 'Bỏ phần này']]]), ...fades], (sound, values) => {
    const { from, to } = parsePart(values.start, values.end, seconds(sound));
    if (values.how === 'remove' && from === 0 && to >= seconds(sound)) throw new InputError('That would remove the whole sound.', 'Như vậy sẽ bỏ toàn bộ âm thanh.');
    return faded(values.how === 'remove' ? removed(sound, from, to) : cut(sound, from, to), Number(values.in), Number(values.out));
  }, { max: 1, player: 'part' }),
  { id: 'audio-joiner', accept: mediaTypes, hint: soundHint, action: ['Join', 'Ghép'], min: 2, max: 50, ordered: true, fields: [select('between', ['Between files', 'Giữa các tệp'], [['none', ['Straight on', 'Nối liền']], ['gap', ['Silence', 'Khoảng lặng']], ['cross', ['Cross-fade', 'Chuyển mượt']]]), range('length', ['Silence or cross-fade', 'Khoảng lặng hoặc chuyển mượt'], 2, .5, 10, ['s', 'giây'], .5), saveAs, bitrate], run: async (files, values, context) => {
    const sounds = await each(files, context, (file) => readSound(file, context)), length = Number(values.length);
    return { files: [await savedSound(joined(sounds, values.between === 'none' ? 0 : values.between === 'gap' ? length : -length), 'joined', values, context)] };
  } },
  soundMode('audio-fade', '-fade', ['Apply', 'Áp dụng'], [{ ...fades[0], initial: '3' }, { ...fades[1], initial: '3' }], (sound, values) => faded(sound, Number(values.in), Number(values.out))),
  { ...soundMode('remove-silence', '', '', [], (sound) => sound), action: ['Remove silence', 'Bỏ khoảng lặng'], fields: [range('threshold', ['Quieter than', 'Nhỏ hơn'], -40, -70, -10, 'dB'), range('shortest', ['Longer than', 'Dài hơn'], .5, .1, 5, ['s', 'giây'], .1), range('keep', ['Leave', 'Chừa lại'], .2, 0, 2, ['s', 'giây'], .1), saveAs, bitrate], run: async (files, values, context) => {
    let count = 0, saved = 0;
    const results = await each(files, context, async (file) => {
      const sound = await readSound(file, context), found = silences(sound, Number(values.threshold), Number(values.shortest)), made = withoutSilence(sound, found, Number(values.keep));
      count += found.length; saved += seconds(sound) - seconds(made);
      return savedSound(made, stem(file.name) + '-no-silence', values, context);
    });
    return { files: results, rows: [[['Silences found', 'Số khoảng lặng'], context.num(count)], [['Time removed', 'Thời gian đã bỏ'], formatTime(saved)]] };
  } },
  soundMode('reverse-audio', '-reversed', ['Reverse', 'Đảo ngược'], [], reversed),
  soundMode('audio-looper', '-loop', ['Repeat', 'Lặp lại'], [range('times', ['Times', 'Số lần'], 4, 2, 100), range('cross', ['Cross-fade', 'Chuyển mượt'], 0, 0, 5, ['s', 'giây'], .5)], (sound, values) => {
    const times = Number(values.times);
    if (seconds(sound) * times > 3 * 3600) throw new InputError('That would be longer than 3 hours.', 'Kết quả sẽ dài hơn 3 giờ.');
    return joined(Array.from({ length: times }, () => sound), -Number(values.cross));
  }, { max: 1 }),
];
