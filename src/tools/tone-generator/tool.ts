import { Waves } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'tone-generator',
  groupKey: 'groups.audio',
  keywords: ['sine wave', 'frequency generator', 'test tone', 'tạo âm thanh', 'tần số'],
  icon: Waves,
  pages: [
    'frequency-sweep-generator', 'noise-generator', 'binaural-beats-generator', 'dtmf-tone-generator',
  ],
  load: () => import('./view.tsx'),
});
