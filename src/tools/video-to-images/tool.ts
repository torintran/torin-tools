import { Images } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'video-to-images',
  groupKey: 'groups.video',
  keywords: ['extract frames', 'screenshots from video', 'tách khung hình', 'video sang gif'],
  icon: Images,
  pages: [
    'video-thumbnail-generator', 'video-to-gif',
  ],
  load: () => import('./view.tsx'),
});
