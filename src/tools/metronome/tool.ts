import { Drum } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'metronome',
  groupKey: 'groups.audio',
  keywords: ['beat', 'tempo', 'bpm', 'nhịp', 'máy đếm nhịp'],
  icon: Drum,
  pages: [
    'bpm-counter',
  ],
  load: () => import('./view.tsx'),
});
