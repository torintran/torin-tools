import { Scaling } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-resizer',
  groupKey: 'groups.images',
  keywords: ['resize', 'scale', 'dimensions', 'đổi kích thước ảnh'],
  icon: Scaling,
  pages: [
    'resize-image-by-percentage', 'social-media-image-resizer', 'instagram-image-resizer', 'youtube-thumbnail-resizer',
  ],
  load: () => import('./view.tsx'),
});
