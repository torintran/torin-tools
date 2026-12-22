import { formatBytes } from '../../app/history/format.ts';
import type { FileMode } from '../../shared/file-tool/types.ts';
import { openMedia, videoTypes } from '../../shared/media/media.ts';
import { formatTime } from '../../shared/media/time.ts';
import { videoHint, videoTrack } from '../../shared/media/video.ts';
import type { L, Row } from '../../shared/quick-tool/types.ts';

const names: Record<string, string> = { avc: 'H.264 (AVC)', hevc: 'H.265 (HEVC)', av1: 'AV1', vp9: 'VP9', vp8: 'VP8', aac: 'AAC', opus: 'Opus', mp3: 'MP3', vorbis: 'Vorbis', flac: 'FLAC' };
const divisor = (a: number, b: number): number => b ? divisor(b, a % b) : a;
/** "16:9", or a decimal when the exact ratio says little. */
export function ratio(width: number, height: number) {
  const known = [[16, 9], [9, 16], [4, 3], [3, 4], [1, 1], [21, 9], [4, 5], [3, 2], [2, 3]].find(([w, h]) => Math.abs(width / height / (w / h) - 1) < .01), by = divisor(width, height);
  return known ? known.join(':') : width / by < 50 ? `${width / by}:${height / by}` : (width / height).toFixed(2) + ':1';
}
export const modes: readonly FileMode[] = [
  { id: 'video-inspector', accept: videoTypes, hint: videoHint, player: 'whole', fields: [], async run([file], _, context) {
    const input = await openMedia(file);
    try {
      const track = await videoTrack(input, file), sound = await input.getPrimaryAudioTrack(), duration = await input.computeDuration(), format = await input.getFormat(), width = await track.getDisplayWidth(), height = await track.getDisplayHeight(), stats = await track.computePacketStats(300), codec = await track.getCodec(), tags = await input.getMetadataTags(), yes = (value: boolean) => context.t(value ? ['Yes', 'Có'] : ['No', 'Không']), rate = (value: number) => context.num(value / 1000, 0) + ' kbps', name = (value: string | null) => value ? names[value] ?? value.toUpperCase() : '?';
      const rows: (Row | false | undefined | null | '')[] = [[['Length', 'Thời lượng'], formatTime(duration)], [['Picture size', 'Kích thước hình'], `${width} × ${height} px`], [['Shape', 'Tỷ lệ'], ratio(width, height)], [['Pictures a second', 'Số hình mỗi giây'], context.num(stats.averagePacketRate, 2)], [['File size', 'Dung lượng'], formatBytes(file.size, context.locale)], [['Container', 'Định dạng tệp'], format.name], [['Video codec', 'Bộ mã hóa hình'], name(codec)], [['Video bitrate', 'Bitrate hình'], rate(stats.averageBitrate)], [['Turned', 'Xoay'], await track.getRotation() + '°'], [['HDR', 'HDR'], yes(await track.hasHighDynamicRange())], [['Plays in this browser', 'Phát được trong trình duyệt này'], yes(await track.canDecode())]];
      if (sound) rows.push([['Audio codec', 'Bộ mã hóa tiếng'], name(await sound.getCodec())], [['Audio', 'Âm thanh'], `${context.num(await sound.getSampleRate())} Hz · ${context.t([await sound.getNumberOfChannels() === 1 ? '1 channel' : `${await sound.getNumberOfChannels()} channels`, `${await sound.getNumberOfChannels()} kênh`])}`], [['Audio bitrate', 'Bitrate tiếng'], rate((await sound.computePacketStats(300)).averageBitrate)]);
      else rows.push([['Audio', 'Âm thanh'], context.t(['None', 'Không có'])]);
      for (const [label, value] of [[['Title', 'Tiêu đề'], tags.title], [['Date', 'Ngày'], tags.date?.toLocaleDateString(context.locale === 'vi' ? 'vi-VN' : 'en-US')]] as [L, string | undefined][]) if (value) rows.push([label, value]);
      return { rows: rows.filter((row): row is Row => Boolean(row)) };
    } finally { input.dispose(); }
  } },
];
