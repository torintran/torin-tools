import { Video } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'screen-recorder',
  groupKey: 'groups.video',
  keywords: ['record screen', 'record voice', 'camera', 'webcam', 'quay màn hình', 'ghi âm'],
  icon: Video,
  pages: [
    'webcam-recorder', 'voice-recorder', 'webcam-photo',
  ],
  load: () => import('./view.tsx'),
});
