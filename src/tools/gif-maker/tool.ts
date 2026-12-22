import { Film } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'gif-maker',
  groupKey: 'groups.images',
  keywords: ['animated gif', 'images to gif', 'tạo ảnh động'],
  icon: Film,
  pages: [
    'gif-to-frames', 'reverse-gif', 'change-gif-speed',
  ],
  load: () => import('./view.tsx'),
});
