import type { FileMode } from '../../shared/file-tool/types.ts';
import { select } from '../../shared/image/fields.ts';
import { each, stem } from '../../shared/image/files.ts';
import { bitrate, savedSound, saveAs, soundHint } from '../../shared/media/audio-mode.ts';
import { audioTypes, mediaTypes, readSound, type SoundFormat } from '../../shared/media/media.ts';
import { mixed, resampled } from '../../shared/media/sound.ts';
import type { L } from '../../shared/quick-tool/types.ts';

const action: L = ['Convert', 'Chuyển đổi'];
const convert = (id: string, accept: string, format?: SoundFormat, hint: L = soundHint): FileMode => ({
  id, accept, hint, action, max: 50, fields: [...(format ? [] : [saveAs]), ...(format === 'wav' ? [] : [bitrate])],
  run: async (files, values, context) => ({
    files: await each(files, context, async (file) => ({ ...await savedSound(await readSound(file, context), stem(file.name), values, context, format), before: format === 'wav' ? undefined : file.size })),
    note: (format ?? values.format) === 'wav' ? ['WAV files are large, and converting from MP3 does not bring back lost detail.', 'Tệp WAV khá lớn và chuyển từ MP3 không khôi phục được phần đã mất.'] : undefined,
  }),
});
export const modes: readonly FileMode[] = [
  convert('audio-converter', mediaTypes), convert('wav-to-mp3', '.wav,audio/wav,audio/x-wav', 'mp3', 'WAV'), convert('mp3-to-wav', '.mp3,audio/mpeg', 'wav', 'MP3'),
  convert('m4a-to-mp3', '.m4a,.aac,audio/mp4,audio/x-m4a,audio/aac', 'mp3', 'M4A, AAC'), convert('ogg-to-mp3', '.ogg,.oga,.opus,audio/ogg', 'mp3', 'OGG, Opus'), convert('flac-to-mp3', '.flac,audio/flac,audio/x-flac', 'mp3', 'FLAC'),
  convert('video-to-mp3', mediaTypes, 'mp3', ['MP4, MOV, WebM or MKV video. Files never leave your browser.', 'Video MP4, MOV, WebM hoặc MKV. Tệp không rời khỏi trình duyệt.']),
  { id: 'compress-audio', accept: audioTypes, hint: soundHint, action: ['Compress', 'Nén'], max: 50, fields: [select('level', ['For', 'Dùng cho'], [['128', ['Music, 128 kbps', 'Nhạc, 128 kbps']], ['96', ['Music, smaller, 96 kbps', 'Nhạc, nhỏ hơn, 96 kbps']], ['48', ['Speech, 48 kbps', 'Giọng nói, 48 kbps']], ['32', ['Speech, smallest, 32 kbps', 'Giọng nói, nhỏ nhất, 32 kbps']]])], run: async (files, values, context) => {
    let kept = 0;
    const results = await each(files, context, async (file) => {
      const sound = await readSound(file, context), speech = Number(values.level) < 64, made = await savedSound(speech ? resampled(mixed(sound), Math.min(24_000, sound.rate)) : sound, stem(file.name) + '-small', { kbps: values.level }, context, 'mp3');
      if (made.blob.size < file.size) return { ...made, before: file.size };
      kept++;
      return { name: file.name, blob: file, before: file.size };
    });
    return { files: results, note: kept ? [`${kept} file(s) were already smaller, so the original is kept.`, `${kept} tệp đã nhỏ hơn sẵn nên giữ bản gốc.`] : undefined };
  } },
];
