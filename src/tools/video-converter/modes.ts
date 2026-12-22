import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, number, select } from '../../shared/image/fields.ts';
import { each } from '../../shared/image/files.ts';
import { videoTypes } from '../../shared/media/media.ts';
import { convertVideo, even, videoFormat, videoHint, videoQuality, type VideoFormat } from '../../shared/media/video.ts';
import { InputError, type L } from '../../shared/quick-tool/types.ts';

const share = (values: Readonly<Record<string, string>>) => Number(values.quality) / 100;
const convert = (id: string, accept: string, format?: VideoFormat, hint: L = videoHint): FileMode => ({
  id, accept, hint, max: 20, player: 'whole', action: ['Convert', 'Chuyển đổi'], fields: [...(format ? [] : [videoFormat]), videoQuality, check('copy', ['Keep the original picture when possible (fast, no loss)', 'Giữ nguyên hình gốc khi có thể (nhanh, không giảm chất lượng)'], true)],
  run: async (files, values, context) => {
    const { Quality } = await import('mediabunny');
    return { files: await each(files, context, async (file) => ({ ...await convertVideo(file, format ?? values.format as VideoFormat, '', context, () => ({ copy: values.copy === '1', video: { quality: new Quality({ quality: share(values) }) } })), before: file.size })) };
  },
});
const heights = [['2160', '4K (2160p)'], ['1440', '1440p'], ['1080', '1080p'], ['720', '720p'], ['480', '480p'], ['360', '360p']] as const;
export const modes: readonly FileMode[] = [
  convert('video-converter', videoTypes), convert('mp4-to-webm', '.mp4,.m4v,video/mp4', 'webm', 'MP4'), convert('webm-to-mp4', '.webm,video/webm', 'mp4', 'WebM'), convert('mov-to-mp4', '.mov,video/quicktime', 'mp4', 'MOV'), convert('mkv-to-mp4', '.mkv,video/x-matroska', 'mp4', 'MKV'),
  { id: 'compress-video', accept: videoTypes, hint: videoHint, max: 10, player: 'whole', action: ['Compress', 'Nén'], fields: [select('how', ['Compress to', 'Nén theo'], [['size', ['A file size', 'Dung lượng']], ['quality', ['A quality', 'Chất lượng']]]), number('mb', ['File size', 'Dung lượng'], '25', .5, 2000, 'MB'), { ...videoQuality, initial: '40' }, select('height', ['Largest height', 'Chiều cao tối đa'], [['0', ['Keep', 'Giữ nguyên']], ...heights], '720'), { ...videoFormat, options: videoFormat.options!.slice(0, 2) }], run: async (files, values, context) => {
    const { Quality } = await import('mediabunny');
    let kept = 0;
    const results = await each(files, context, async (file) => {
      const made = await convertVideo(file, values.format as VideoFormat, '-compressed', context, ({ height, duration }) => {
        const limit = Number(values.height), size = limit && height > limit ? { height: limit } : {};
        if (values.how === 'quality') return { video: { ...size, quality: new Quality({ quality: share(values) }) }, audio: { bitrate: 96_000 } };
        // Leaves room for sound and the file's own bookkeeping.
        const total = Number(values.mb) * 8_000_000 * .94 / duration, sound = Math.min(96_000, Math.max(24_000, total * .15)), picture = total - sound;
        if (picture < 40_000) throw new InputError(`${values.mb} MB is too small for a video this long. Cut it first or allow more.`, `${values.mb} MB quá nhỏ cho video dài thế này. Hãy cắt bớt hoặc tăng dung lượng.`);
        return { video: { ...size, quality: new Quality({ bitrate: Math.round(Math.min(picture, file.size * 8 / duration)) }) }, audio: { bitrate: Math.round(sound) } };
      });
      if (made.blob.size < file.size) return { ...made, before: file.size };
      kept++;
      return { name: file.name, blob: file, before: file.size };
    });
    return { files: results, note: kept ? [`${kept} file(s) were already smaller, so the original is kept.`, `${kept} tệp đã nhỏ hơn sẵn nên giữ bản gốc.`] : undefined };
  } },
  { id: 'resize-video', accept: videoTypes, hint: videoHint, max: 10, player: 'whole', action: ['Resize', 'Đổi kích thước'], fields: [select('to', ['Size', 'Kích thước'], [...heights, ['1080x1920', ['Vertical, 1080 × 1920', 'Dọc, 1080 × 1920']], ['1080x1080', ['Square, 1080 × 1080', 'Vuông, 1080 × 1080']], ['1080x1350', ['Portrait, 1080 × 1350', 'Chân dung, 1080 × 1350']], ['own', ['My own size', 'Tự nhập']]], '720'), number('width', ['Own width', 'Chiều rộng tự nhập'], '', 16, 7680, 'px', true), number('height', ['Own height', 'Chiều cao tự nhập'], '', 16, 4320, 'px', true), select('fit', ['If the shape differs', 'Nếu khác tỷ lệ'], [['contain', ['Add bars', 'Thêm viền đen']], ['cover', ['Cut the edges', 'Cắt mép']], ['fill', ['Stretch', 'Kéo giãn']]]), { ...videoQuality, initial: '75' }, videoFormat], run: async (files, values, context) => {
    const { Quality } = await import('mediabunny');
    return { files: await each(files, context, async (file) => {
      let made = '';
      const result = await convertVideo(file, values.format as VideoFormat, '-resized', context, ({ width, height }) => {
        const [first, second] = values.to.split('x').map(Number);
        let size = second ? [first, second] : [even(first * width / height), first];
        if (values.to === 'own') {
          const w = Number(values.width), h = Number(values.height);
          if (!w && !h) throw new InputError('Type a width, a height or both.', 'Hãy nhập chiều rộng, chiều cao hoặc cả hai.');
          size = [even(w || h * width / height), even(h || w * height / width)];
        }
        made = `${size[0]} × ${size[1]} px · `;
        return { video: { width: size[0], height: size[1], fit: values.fit as 'fill', quality: new Quality({ quality: share(values) }) } };
      });
      return { ...result, detail: made + result.detail, before: file.size };
    }) };
  } },
];
