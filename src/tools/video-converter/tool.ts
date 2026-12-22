import { FileVideo } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'video-converter',
  groupKey: 'groups.video',
  keywords: ['change video format', 'đổi định dạng video', 'nén video'],
  icon: FileVideo,
  pages: [
    'mp4-to-webm', 'webm-to-mp4', 'mov-to-mp4', 'mkv-to-mp4', 'compress-video', 'resize-video',
  ],
  load: () => import('./view.tsx'),
});
