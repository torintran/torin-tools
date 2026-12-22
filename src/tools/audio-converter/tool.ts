import { AudioLines } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'audio-converter',
  groupKey: 'groups.audio',
  keywords: ['mp3 converter', 'change audio format', 'đổi định dạng âm thanh', 'tách nhạc từ video'],
  icon: AudioLines,
  pages: [
    'wav-to-mp3', 'mp3-to-wav', 'm4a-to-mp3', 'ogg-to-mp3', 'flac-to-mp3', 'video-to-mp3', 'compress-audio',
  ],
  load: () => import('./view.tsx'),
});
