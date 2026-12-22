import type { FileContext, FileMode, OutputFile } from '../file-tool/types.ts';
import { range, select } from '../image/fields.ts';
import { each, stem } from '../image/files.ts';
import type { Field, L, Values } from '../quick-tool/types.ts';
import { audioTypes, encodeSound, readSound, soundFormats, type SoundFormat } from './media.ts';
import type { Sound } from './sound.ts';
import { formatTime } from './time.ts';

export const saveAs = select('format', ['Save as', 'Lưu dạng'], soundFormats);
export const bitrate = select('kbps', ['Quality', 'Chất lượng'], [['128', '128 kbps'], ['192', '192 kbps'], ['256', '256 kbps'], ['320', '320 kbps'], ['64', '64 kbps']], '192');
export const soundHint: L = ['MP3, WAV, M4A, OGG, FLAC, or a video with sound. Files never leave your browser.', 'MP3, WAV, M4A, OGG, FLAC hoặc video có tiếng. Tệp không rời khỏi trình duyệt.'];
export async function savedSound(sound: Sound, name: string, values: Values, context: FileContext, format = values.format as SoundFormat): Promise<OutputFile> {
  return { name: `${name}.${format}`, blob: await encodeSound(sound, format, Number(values.kbps ?? 192), context), detail: formatTime(sound.channels[0].length / sound.rate) };
}
/** Mode that changes each file's sound by itself. */
export function soundMode(id: string, suffix: string, action: L, fields: readonly Field[], change: (sound: Sound, values: Values, context: FileContext) => Sound | Promise<Sound>, more: Partial<FileMode> = {}): FileMode {
  return { id, accept: audioTypes + ',video/*', hint: soundHint, action, max: 20, player: 'whole', fields: [...fields, saveAs, bitrate], run: async (files, values, context) => ({
    files: await each(files, context, async (file) => { const sound = await readSound(file, context); context.check(); return savedSound(await change(sound, values, context), stem(file.name) + suffix, values, context); }),
  }), ...more };
}
export { range, select };
