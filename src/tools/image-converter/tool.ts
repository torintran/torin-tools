import { RefreshCw } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-converter',
  groupKey: 'groups.images',
  keywords: ['convert image', 'jpg', 'png', 'webp', 'avif', 'bmp', 'đổi định dạng ảnh'],
  icon: RefreshCw,
  pages: [
    'png-to-jpg', 'jpg-to-png', 'webp-to-png', 'webp-to-jpg', 'png-to-webp', 'jpg-to-webp', 'avif-to-jpg', 'avif-to-png', 'bmp-to-png', 'bmp-to-jpg', 'gif-to-png', 'gif-to-jpg', 'svg-to-jpg', 'png-to-bmp', 'image-to-base64',
  ],
  load: () => import('./view.tsx'),
});
