import type { Input, InputAudioTrack } from 'mediabunny';
import { Superseded, type FileContext } from '../file-tool/types.ts';
import { InputError } from '../quick-tool/types.ts';
import type { Sound } from './sound.ts';

export const audioTypes = 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.weba';
export const videoTypes = 'video/*,.mp4,.m4v,.mov,.webm,.mkv,.ts';
export const mediaTypes = audioTypes + ',' + videoTypes;

/** Opens a sound or video file. Only the parts that are needed are read from disk. */
export async function openMedia(file: File): Promise<Input> {
  const { ALL_FORMATS, BlobSource, Input } = await import('mediabunny'), input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  if (!await input.canRead()) throw new InputError(`“${file.name}” is not a sound or video file this tool can read.`, `“${file.name}” không phải tệp âm thanh hoặc video mà công cụ đọc được.`);
  return input;
}
const longest = 3 * 3600;
/** All of a file's sound, as numbers. */
export async function readSound(file: File, context: Pick<FileContext, 'check'>): Promise<Sound> {
  let input: Input | undefined, track: InputAudioTrack | null = null;
  try { input = await openMedia(file); track = await input.getPrimaryAudioTrack(); } catch { /* The browser may still know the format. */ }
  try {
    if (input && !track) throw new InputError(`“${file.name}” has no sound.`, `“${file.name}” không có âm thanh.`);
    if (track && await track.computeDuration() > longest) throw new InputError('This file is longer than 3 hours. Cut it into parts first.', 'Tệp này dài hơn 3 giờ. Hãy cắt nhỏ trước.');
    context.check();
    if (track && await track.canDecode()) {
      const { AudioBufferSink } = await import('mediabunny'), rate = await track.getSampleRate(), count = await track.getNumberOfChannels(), pieces: { at: number; buffer: AudioBuffer }[] = [];
      let length = 0;
      for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers()) { const at = Math.round(timestamp * rate); pieces.push({ at, buffer }); length = Math.max(length, at + buffer.length); context.check(); }
      const channels = Array.from({ length: count }, () => new Float32Array(length));
      // Sound before zero is what the encoder added to get going; players skip it.
      for (const { at, buffer } of pieces) channels.forEach((data, index) => { const part = buffer.getChannelData(Math.min(index, buffer.numberOfChannels - 1)); if (at + part.length > 0) data.set(at < 0 ? part.subarray(-at) : part, Math.max(0, at)); });
      if (length) return { rate, channels };
    }
    const rate = track ? await track.getSampleRate() : 44_100, buffer = await new OfflineAudioContext(1, 1, Math.min(96_000, Math.max(8000, rate))).decodeAudioData(await file.arrayBuffer());
    return { rate: buffer.sampleRate, channels: Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index)) };
  } catch (error) {
    if (error instanceof InputError || error instanceof Superseded) throw error;
    throw new InputError(`This browser cannot read the sound in “${file.name}”.`, `Trình duyệt này không đọc được âm thanh trong “${file.name}”.`);
  } finally { input?.dispose(); }
}
export type SoundFormat = 'mp3' | 'wav' | 'm4a' | 'ogg';
export const soundFormats = [['mp3', 'MP3'], ['wav', 'WAV'], ['m4a', 'M4A (AAC)'], ['ogg', 'OGG (Opus)']] as const;

export async function encodeSound(sound: Sound, format: SoundFormat, kbps: number, context: Pick<FileContext, 'check' | 'progress'>): Promise<Blob> {
  const { encodeWav, resampled, withChannels } = await import('./sound.ts');
  if (!sound.channels[0].length) throw new InputError('Nothing is left of the sound.', 'Không còn âm thanh nào.');
  if (format === 'wav') return new Blob([encodeWav(sound)], { type: 'audio/wav' });
  let ready = withChannels(sound, Math.min(2, sound.channels.length));
  if (format === 'mp3') {
    const { Mp3Encoder } = await import('@breezystack/lamejs');
    if (![8000, 11_025, 12_000, 16_000, 22_050, 24_000, 32_000, 44_100, 48_000].includes(ready.rate)) ready = resampled(ready, 44_100);
    const encoder = new Mp3Encoder(ready.channels.length, ready.rate, ready.rate < 32_000 ? Math.min(160, kbps) : kbps), whole = ready.channels.map((data) => Int16Array.from(data, (value) => Math.max(-1, Math.min(1, value)) * 32767)), parts: Uint8Array[] = [], step = 1152 * 60;
    for (let at = 0; at < whole[0].length; at += step) {
      parts.push(encoder.encodeBuffer(whole[0].subarray(at, at + step), whole[1]?.subarray(at, at + step)).slice());
      context.progress(at / whole[0].length);
      // Lets the page draw, and stop, between pieces.
      await new Promise((resolve) => setTimeout(resolve));
      context.check();
    }
    parts.push(encoder.flush().slice());
    return new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
  }
  const { AudioBufferSource, BufferTarget, canEncodeAudio, Mp4OutputFormat, OggOutputFormat, Output, Quality } = await import('mediabunny'), codec = format === 'm4a' ? 'aac' : 'opus';
  if (ready.rate !== 48_000 && (codec === 'opus' || ready.rate !== 44_100)) ready = resampled(ready, 48_000);
  if (!await canEncodeAudio(codec, { numberOfChannels: ready.channels.length, sampleRate: ready.rate })) throw new InputError(`This browser cannot write ${format === 'm4a' ? 'M4A' : 'OGG'} files. Choose MP3 or WAV.`, `Trình duyệt này không ghi được tệp ${format === 'm4a' ? 'M4A' : 'OGG'}. Hãy chọn MP3 hoặc WAV.`);
  const target = new BufferTarget(), output = new Output({ format: format === 'm4a' ? new Mp4OutputFormat() : new OggOutputFormat(), target }), source = new AudioBufferSource({ codec, quality: new Quality({ bitrate: kbps * 1000 }) });
  output.addAudioTrack(source);
  await output.start();
  try {
    for (let at = 0; at < ready.channels[0].length; at += ready.rate) {
      const size = Math.min(ready.rate, ready.channels[0].length - at), buffer = new AudioBuffer({ length: size, sampleRate: ready.rate, numberOfChannels: ready.channels.length });
      ready.channels.forEach((data, index) => buffer.copyToChannel(data.subarray(at, at + size) as Float32Array<ArrayBuffer>, index));
      await source.add(buffer);
      context.progress(at / ready.channels[0].length);
      context.check();
    }
    await output.finalize();
  } catch (error) { await output.cancel(); throw error; }
  return new Blob([target.buffer!], { type: format === 'm4a' ? 'audio/mp4' : 'audio/ogg' });
}
