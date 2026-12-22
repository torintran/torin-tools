import { formatBytes } from '../../app/history/format.ts';
import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, color, number, paint, range, select } from '../../shared/image/fields.ts';
import { encode, makeCanvas, stem } from '../../shared/image/files.ts';
import { soundHint } from '../../shared/media/audio-mode.ts';
import { mediaTypes, openMedia, readSound } from '../../shared/media/media.ts';
import { measure, mixed, resampled, seconds, spectrum, toDecibels } from '../../shared/media/sound.ts';
import { formatTime } from '../../shared/media/time.ts';
import { InputError, type Row } from '../../shared/quick-tool/types.ts';

const size = [number('width', ['Width', 'Chiều rộng'], '1600', 100, 8000), number('height', ['Height', 'Chiều cao'], '400', 50, 4000)];
/** Lowest and highest value for each of `count` equal parts. */
export function peaks(data: Float32Array, count: number) {
  return Array.from({ length: count }, (_, index) => {
    let low = 0, high = 0;
    for (let at = Math.floor(index * data.length / count), end = Math.max(at + 1, Math.floor((index + 1) * data.length / count)); at < end; at++) { const value = data[at] ?? 0; if (value < low) low = value; if (value > high) high = value; }
    return [low, high] as const;
  });
}
/** Dark blue through red to yellow, for 0 to 1. */
function heat(value: number) {
  const stops = [[8, 8, 40], [70, 20, 110], [190, 40, 90], [245, 130, 40], [255, 245, 160]], at = Math.min(.9999, Math.max(0, value)) * 4, index = Math.floor(at), share = at - index;
  return stops[index].map((start, channel) => start + (stops[index + 1][channel] - start) * share);
}
export const modes: readonly FileMode[] = [
  { id: 'audio-inspector', accept: mediaTypes, hint: soundHint, player: 'whole', fields: [], async run([file], _, context) {
    const input = await openMedia(file).catch(() => undefined), track = await input?.getPrimaryAudioTrack(), tags = await input?.getMetadataTags(), kind = await input?.getFormat(), codec = await track?.getCodec(), rate = await track?.getAverageBitrate(), original = await track?.getSampleRate();
    input?.dispose();
    const sound = await readSound(file, context), { peak, rms, clipped } = measure(sound), level = (value: number) => value ? context.num(toDecibels(value), 1) + ' dBFS' : '−∞';
    const rows: (Row | false | '' | null | undefined)[] = [[['Length', 'Thời lượng'], formatTime(seconds(sound))], kind && [['Container', 'Định dạng tệp'], kind.name], codec && [['Codec', 'Bộ mã hóa'], codec.toUpperCase()], [['Sample rate', 'Tần số lấy mẫu'], context.num(original ?? sound.rate) + ' Hz'], [['Channels', 'Số kênh'], sound.channels.length === 1 ? context.t(['1 (mono)', '1 (mono)']) : sound.channels.length === 2 ? '2 (stereo)' : String(sound.channels.length)],
      [['Average bitrate', 'Bitrate trung bình'], context.num((rate || file.size * 8 / seconds(sound)) / 1000, 0) + ' kbps'], [['File size', 'Dung lượng'], formatBytes(file.size, context.locale)], [['Loudest moment', 'Đỉnh âm'], level(peak)], [['Average level', 'Mức trung bình'], level(rms)], [['Clipped samples', 'Mẫu bị cắt đỉnh'], context.num(clipped)],
      tags?.title && [['Title', 'Tên bài'], tags.title], tags?.artist && [['Artist', 'Nghệ sĩ'], tags.artist], tags?.album && [['Album', 'Album'], tags.album], tags?.genre && [['Genre', 'Thể loại'], tags.genre], tags?.date && [['Date', 'Ngày'], String(tags.date.getFullYear())]];
    return { rows: rows.filter((row): row is Row => Boolean(row)) };
  } },
  { id: 'waveform-generator', accept: mediaTypes, hint: soundHint, fields: [select('style', ['Style', 'Kiểu'], [['bars', ['Bars', 'Cột']], ['solid', ['Solid', 'Liền khối']]]), ...size, color('color', ['Wave color', 'Màu sóng'], '#1b5e46'), color('back', ['Background', 'Màu nền'], '#ffffff'), check('clear', ['Transparent background', 'Nền trong suốt'])], async run([file], values, context) {
    const sound = mixed(await readSound(file, context)), width = Number(values.width), height = Number(values.height), { canvas, pen } = makeCanvas(width, height), bars = values.style === 'bars', step = bars ? Math.max(4, Math.round(width / 200)) : 1, list = peaks(sound.channels[0], Math.floor(width / step)), top = Math.max(.01, ...list.map(([low, high]) => Math.max(-low, high)));
    if (values.clear !== '1') { pen.fillStyle = paint(values.back); pen.fillRect(0, 0, width, height); }
    pen.fillStyle = paint(values.color);
    pen.beginPath();
    list.forEach(([low, high], index) => {
      const x = index * step, up = high / top * height * .46, down = -low / top * height * .46;
      if (bars) { const half = Math.max(1, up, down); pen.roundRect(x + step * .15, height / 2 - half, step * .7, half * 2, step * .35); } else pen.rect(x, height / 2 - Math.max(.5, up), 1, Math.max(1, up + down));
    });
    pen.fill();
    return { files: [{ name: stem(file.name) + '-waveform.png', blob: await encode(canvas, 'png'), detail: `${width} × ${height} px` }] };
  } },
  { id: 'spectrogram-generator', accept: mediaTypes, hint: soundHint, fields: [select('top', ['Highest pitch', 'Tần số cao nhất'], [['22050', '22 kHz'], ['16000', '16 kHz'], ['8000', '8 kHz'], ['4000', '4 kHz']]), select('scale', ['Scale', 'Thang'], [['linear', ['Linear', 'Tuyến tính']], ['log', ['Musical (log)', 'Âm nhạc (log)']]]), ...size, range('range', ['Range', 'Dải mức'], 80, 30, 120, 'dB')], async run([file], values, context) {
    let sound = mixed(await readSound(file, context));
    const top = Math.min(Number(values.top), sound.rate / 2), width = Math.round(Number(values.width)), height = Math.round(Number(values.height)), window = 2048;
    if (sound.rate > top * 4) sound = resampled(sound, Math.round(top * 2.5));
    const data = sound.channels[0], { canvas, pen } = makeCanvas(width, height), image = pen.createImageData(width, height), shape = Float32Array.from({ length: window }, (_, index) => .5 - .5 * Math.cos(2 * Math.PI * index / (window - 1)));
    if (data.length < window) throw new InputError('This sound is too short.', 'Âm thanh này quá ngắn.');
    for (let x = 0; x < width; x++) {
      const start = Math.floor(x / width * (data.length - window)), strength = spectrum(Float32Array.from(shape, (factor, index) => factor * data[start + index]));
      for (let y = 0; y < height; y++) {
        const share = 1 - y / height, pitch = values.scale === 'log' ? 40 * (top / 40) ** share : top * share, bin = Math.min(strength.length - 1, pitch / sound.rate * window), low = Math.floor(bin), value = strength[low] + ((strength[low + 1] ?? 0) - strength[low]) * (bin - low), [r, g, b] = heat(1 + toDecibels(value * 2 + 1e-9) / Number(values.range)), at = (y * width + x) * 4;
        image.data[at] = r; image.data[at + 1] = g; image.data[at + 2] = b; image.data[at + 3] = 255;
      }
      if (x % 40 === 0) { context.progress(x / width); await new Promise((resolve) => setTimeout(resolve)); context.check(); }
    }
    pen.putImageData(image, 0, 0);
    return { files: [{ name: stem(file.name) + '-spectrogram.png', blob: await encode(canvas, 'png'), detail: `0–${context.num(top / 1000, 1)} kHz · ${formatTime(seconds(sound))}` }], note: ['Time runs from left to right and pitch from bottom to top. Brighter is louder.', 'Thời gian chạy từ trái sang phải, tần số từ dưới lên trên. Càng sáng càng to.'] };
  } },
];
