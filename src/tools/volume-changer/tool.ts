import { Volume2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'volume-changer',
  groupKey: 'groups.audio',
  keywords: ['louder', 'boost volume', 'tăng âm lượng', 'chỉnh âm thanh'],
  icon: Volume2,
  pages: [
    'normalize-audio', 'audio-speed-changer', 'audio-pitch-changer', 'stereo-to-mono', 'swap-audio-channels',
  ],
  load: () => import('./view.tsx'),
});
