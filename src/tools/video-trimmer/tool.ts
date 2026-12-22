import { Scissors } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'video-trimmer',
  groupKey: 'groups.video',
  keywords: ['cut video', 'edit video', 'cắt video'],
  icon: Scissors,
  pages: [
    'crop-video', 'rotate-video', 'mute-video', 'video-speed-changer',
  ],
  load: () => import('./view.tsx'),
});
