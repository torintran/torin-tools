import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, number, range, select } from '../../shared/image/fields.ts';
import { each, stem } from '../../shared/image/files.ts';
import { openMedia, readSound, videoTypes } from '../../shared/media/media.ts';
import { resampled, stretched, type Sound } from '../../shared/media/sound.ts';
import { formatTime, parsePart } from '../../shared/media/time.ts';
import { convertVideo, even, makeOutput, unreadable, videoFormat, videoHint, videoQuality, videoTrack, type VideoFormat } from '../../shared/media/video.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { frameAt } from '../video-to-images/frames.ts';

const base = { accept: videoTypes, hint: videoHint } as const, high = { ...videoQuality, initial: '75' };
const share = (values: Readonly<Record<string, string>>) => Number(values.quality) / 100;
/** Sound of a sped-up video, in pieces the encoder can take. */
function* buffers(sound: Sound) {
  for (let at = 0; at < sound.channels[0].length; at += sound.rate) {
    const size = Math.min(sound.rate, sound.channels[0].length - at), buffer = new AudioBuffer({ length: size, sampleRate: sound.rate, numberOfChannels: sound.channels.length });
    sound.channels.forEach((data, index) => buffer.copyToChannel(data.subarray(at, at + size) as Float32Array<ArrayBuffer>, index));
    yield buffer;
  }
}
export const modes: readonly FileMode[] = [
  { ...base, id: 'video-trimmer', player: 'part', action: ['Trim', 'Cắt'], fields: [{ id: 'start', kind: 'text', label: ['Start', 'Bắt đầu'], placeholder: '0:00', optional: true }, { id: 'end', kind: 'text', label: ['End', 'Kết thúc'], placeholder: ['End of file', 'Cuối tệp'], optional: true }, high, videoFormat], run: async ([file], values, context) => {
    const { Quality } = await import('mediabunny');
    return { files: [await convertVideo(file, values.format as VideoFormat, '-cut', context, ({ duration }) => { const { from, to } = parsePart(values.start, values.end, duration); return { trim: { start: from, end: to }, video: { quality: new Quality({ quality: share(values) }) } }; })] };
  } },
  { ...base, id: 'crop-video', region: 'one', aspect: 'aspect', pageField: 'at', picture: (file, values) => frameAt(file, Number(values.at) || 0), action: ['Crop', 'Cắt khung'], fields: [select('aspect', ['Shape', 'Tỷ lệ'], [['free', ['Free', 'Tự do']], ['16:9', '16:9'], ['9:16', '9:16'], ['1:1', '1:1'], ['4:5', '4:5'], ['4:3', '4:3']]), number('at', ['Show the picture at', 'Xem hình tại giây'], '0', 0, 100_000, ['s', 'giây']), high, videoFormat], run: async ([file], values, context) => {
    const { Quality } = await import('mediabunny'), area = context.regions[0];
    if (!area) throw new InputError('Drag on the picture to choose the part to keep.', 'Hãy kéo trên hình để chọn phần cần giữ.');
    return { files: [await convertVideo(file, values.format as VideoFormat, '-cropped', context, ({ width, height }) => {
      const w = Math.min(even(area.width * width), Math.floor(width / 2) * 2), h = Math.min(even(area.height * height), Math.floor(height / 2) * 2);
      return { video: { crop: { left: Math.min(Math.round(area.x * width), width - w), top: Math.min(Math.round(area.y * height), height - h), width: w, height: h }, quality: new Quality({ quality: share(values) }) } };
    })] };
  } },
  { ...base, id: 'rotate-video', player: 'whole', max: 10, action: ['Apply', 'Áp dụng'], fields: [select('turn', ['Turn', 'Xoay'], [['90', ['90° clockwise', '90° theo chiều kim đồng hồ']], ['180', '180°'], ['270', ['90° counterclockwise', '90° ngược chiều kim đồng hồ']], ['0', ['No turn', 'Không xoay']]]), check('flip', ['Mirror left and right', 'Lật trái phải']), high, videoFormat], run: async (files, values, context) => {
    const { Quality } = await import('mediabunny');
    return { files: await each(files, context, (file) => convertVideo(file, values.format as VideoFormat, '-rotated', context, () => ({ video: { rotate: Number(values.turn) as 90, flip: values.flip === '1', allowTransformationMetadata: false, quality: new Quality({ quality: share(values) }) } }))) };
  } },
  { ...base, id: 'mute-video', max: 20, player: 'whole', action: ['Remove sound', 'Bỏ tiếng'], fields: [videoFormat], run: async (files, values, context) => ({ files: await each(files, context, async (file) => ({ ...await convertVideo(file, values.format as VideoFormat, '-muted', context, () => ({ copy: true, audio: { discard: true } })), before: file.size })), note: ['The picture is copied as it is where the format allows.', 'Hình được giữ nguyên nếu định dạng cho phép.'] }) },
  { ...base, id: 'video-speed-changer', player: 'whole', action: ['Apply', 'Áp dụng'], fields: [range('speed', ['Speed', 'Tốc độ'], 2, .25, 8, '×', .25), select('sound', ['Sound', 'Âm thanh'], [['keep', ['Same pitch', 'Giữ cao độ']], ['shift', ['Pitch follows the speed', 'Cao độ theo tốc độ']], ['none', ['No sound', 'Bỏ tiếng']]]), high, { ...videoFormat, options: videoFormat.options!.slice(0, 2) }], run: async ([file], values, context) => {
    const { AudioBufferSource, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec, Quality, VideoSampleSink, VideoSampleSource } = await import('mediabunny'), speed = Number(values.speed), format = values.format as VideoFormat, input = await openMedia(file), { output, blob } = await makeOutput(format);
    try {
      const track = await videoTrack(input, file), duration = await input.computeDuration(), width = even(await track.getDisplayWidth()), height = even(await track.getDisplayHeight());
      if (!await track.canDecode()) throw unreadable(file, await track.getCodec());
      const codec = await getFirstEncodableVideoCodec(format === 'mp4' ? ['avc', 'hevc', 'av1', 'vp9'] : ['vp9', 'av1', 'vp8'], { width, height });
      if (!codec) throw new InputError('This browser cannot write video. Try Chrome or Edge.', 'Trình duyệt này không ghi được video. Hãy thử Chrome hoặc Edge.');
      // More than 60 pictures a second only makes the file bigger.
      const picture = new VideoSampleSource({ codec, quality: new Quality({ quality: share(values) }), transform: { width, height, fit: 'fill', rotate: await track.getRotation(), flip: await track.getFlip() } });
      output.addVideoTrack(picture);
      let sound: Sound | undefined, voice: InstanceType<typeof AudioBufferSource> | undefined;
      if (values.sound !== 'none' && await input.getPrimaryAudioTrack()) {
        const original = await readSound(file, context), changed = values.sound === 'keep' ? stretched(original, speed) : resampled(original, original.rate, speed);
        sound = { ...resampled(changed, 48_000), channels: resampled(changed, 48_000).channels.slice(0, 2) };
        const kind = await getFirstEncodableAudioCodec(format === 'mp4' ? ['aac', 'opus'] : ['opus'], { numberOfChannels: sound.channels.length, sampleRate: 48_000 });
        if (kind) output.addAudioTrack(voice = new AudioBufferSource({ codec: kind, quality: new Quality({ bitrate: 128_000 }) }));
      }
      await output.start();
      const writeSound = async () => { if (sound && voice) for (const buffer of buffers(sound)) await voice.add(buffer); voice?.close(); };
      let last = -1;
      const writePicture = async () => {
        for await (const sample of new VideoSampleSink(track).samples()) {
          const at = Math.max(0, sample.timestamp) / speed;
          try {
            if (last >= 0 && at - last < 1 / 61) continue;
            last = at;
            sample.setTimestamp(at); sample.setDuration(sample.duration / speed);
            await picture.add(sample);
          } finally { sample.close(); }
          context.progress(Math.min(1, at * speed / duration)); context.check();
        }
        picture.close();
      };
      await Promise.all([writeSound(), writePicture()]);
      await output.finalize();
      return { files: [{ name: `${stem(file.name)}-${speed}x.${format}`, blob: blob(), detail: formatTime(duration / speed) }] };
    } catch (error) { await output.cancel().catch(() => {}); throw error; } finally { input.dispose(); }
  } },
];
