import type { ConversionVideoOptions, Input, InputVideoTrack } from 'mediabunny';
import type { FileContext, OutputFile } from '../file-tool/types.ts';
import { range, select } from '../image/fields.ts';
import { stem } from '../image/files.ts';
import { InputError, type L } from '../quick-tool/types.ts';
import { openMedia } from './media.ts';
import { formatTime } from './time.ts';

export const videoHint: L = ['MP4, MOV, WebM or MKV. The video is processed on your device and never uploaded.', 'MP4, MOV, WebM hoặc MKV. Video được xử lý trên máy bạn và không tải lên.'];
export type VideoFormat = 'mp4' | 'webm' | 'mov' | 'mkv';
export const videoFormat = select('format', ['Save as', 'Lưu dạng'], [['mp4', 'MP4'], ['webm', 'WebM'], ['mov', 'MOV'], ['mkv', 'MKV']]);
/** Quality from 0 to 1, as the encoder understands it. */
export const videoQuality = range('quality', ['Quality', 'Chất lượng'], 65, 10, 100, '%');
const types: Record<VideoFormat, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska' };
export const even = (value: number) => Math.max(2, Math.round(value / 2) * 2);

export async function videoTrack(input: Input, file: File): Promise<InputVideoTrack> {
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new InputError(`“${file.name}” has no picture.`, `“${file.name}” không có hình.`);
  return track;
}
export function unreadable(file: File, codec: string | null) {
  return new InputError(`This browser cannot read the video in “${file.name}”${codec ? ` (${codec.toUpperCase()})` : ''}. Try Chrome or Edge.`, `Trình duyệt này không đọc được hình trong “${file.name}”${codec ? ` (${codec.toUpperCase()})` : ''}. Hãy thử Chrome hoặc Edge.`);
}
export async function makeOutput(format: VideoFormat) {
  const { BufferTarget, MkvOutputFormat, MovOutputFormat, Mp4OutputFormat, Output, WebMOutputFormat } = await import('mediabunny'), target = new BufferTarget();
  const output = new Output({ target, format: format === 'mp4' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : format === 'mov' ? new MovOutputFormat({ fastStart: 'in-memory' }) : format === 'webm' ? new WebMOutputFormat() : new MkvOutputFormat() });
  return { output, blob: () => new Blob([target.buffer!], { type: types[format] }) };
}
export type Change = { video?: ConversionVideoOptions; audio?: { discard?: boolean; bitrate?: number }; trim?: { start: number; end: number }; /** Keep the original picture data where the new file can hold it. */ copy?: boolean };
/** Converts a video, with changes worked out from its size and length. */
export async function convertVideo(file: File, format: VideoFormat, suffix: string, context: FileContext, plan: (facts: { width: number; height: number; duration: number }) => Change | Promise<Change> = () => ({ copy: true })): Promise<OutputFile> {
  const { canEncodeAudio, canEncodeVideo, Conversion, Quality } = await import('mediabunny'), input = await openMedia(file);
  try {
    const track = await videoTrack(input, file), duration = await input.computeDuration(), width = await track.getDisplayWidth(), height = await track.getDisplayHeight(), change = await plan({ width, height, duration }), { output, blob } = await makeOutput(format);
    // MP4 and MOV can hold VP9 and Opus, but many players then show nothing, so H.264 and AAC are used where possible.
    const apple = format === 'mp4' || format === 'mov', codec = await track.getCodec(), same = Boolean(change.copy && codec && (apple ? ['avc', 'hevc'] : output.format.getSupportedVideoCodecs()).includes(codec));
    const { quality, ...rest } = change.video ?? {}, video: ConversionVideoOptions = same ? rest : { ...rest, quality, forceTranscode: true, ...(apple && await canEncodeVideo('avc', { width: even(width), height: even(height) }) ? { codec: 'avc' } : {}) };
    const sound = await input.getPrimaryAudioTrack(), voice = apple && sound && await canEncodeAudio('aac', { numberOfChannels: await sound.getNumberOfChannels(), sampleRate: await sound.getSampleRate() }) ? { codec: 'aac' as const } : {};
    const conversion = await Conversion.init({ input, output, tracks: 'primary', showWarnings: false, trim: change.trim, video, audio: change.audio?.discard ? { discard: true } : change.audio?.bitrate ? { ...voice, quality: new Quality({ bitrate: change.audio.bitrate }), forceTranscode: true } : voice });
    const lost = conversion.discardedTracks.filter(({ reason }) => reason !== 'discarded_by_user'), picture = lost.find(({ track }) => track.isVideoTrack());
    if (picture) throw picture.reason === 'undecodable_source_codec' || picture.reason === 'unknown_source_codec' ? unreadable(file, codec) : new InputError(`This browser cannot write ${format.toUpperCase()} video. Try WebM, or use Chrome or Edge.`, `Trình duyệt này không ghi được video ${format.toUpperCase()}. Hãy thử WebM, hoặc dùng Chrome hay Edge.`);
    conversion.onProgress = (share) => { try { context.check(); context.progress(share); } catch { void conversion.cancel(); } };
    try { await conversion.execute(); } catch (error) { context.check(); throw error; }
    const made = blob(), length = change.trim ? change.trim.end - change.trim.start : duration, muted = lost.some(({ track }) => track.isAudioTrack());
    return { name: `${stem(file.name)}${suffix}.${format}`, blob: made, detail: formatTime(length) + (muted ? context.t([' · sound could not be kept', ' · không giữ được tiếng']) : '') };
  } finally { input.dispose(); }
}
