import { Stamp } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-watermark',
  groupKey: 'groups.images',
  keywords: ['watermark', 'copyright', 'logo', 'đóng dấu ảnh'],
  icon: Stamp,
  pages: [
    'add-logo-to-image', 'add-text-to-image', 'add-caption-to-image', 'meme-generator',
  ],
  load: () => import('./view.tsx'),
});
