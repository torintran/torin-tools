import { FileAudio } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'audio-inspector',
  groupKey: 'groups.audio',
  keywords: ['audio metadata', 'bitrate', 'loudness', 'thông tin âm thanh'],
  icon: FileAudio,
  pages: [
    'waveform-generator', 'spectrogram-generator',
  ],
  load: () => import('./view.tsx'),
});
