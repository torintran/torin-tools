import { Scissors } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'audio-trimmer',
  groupKey: 'groups.audio',
  keywords: ['cut mp3', 'ringtone maker', 'cắt nhạc', 'cắt mp3'],
  icon: Scissors,
  pages: [
    'audio-joiner', 'audio-fade', 'remove-silence', 'reverse-audio', 'audio-looper',
  ],
  load: () => import('./view.tsx'),
});
