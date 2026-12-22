import { Shrink } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-compressor',
  groupKey: 'groups.images',
  keywords: ['compress', 'optimize', 'reduce size', 'giảm dung lượng', 'nén ảnh'],
  icon: Shrink,
  pages: [
    'compress-jpg', 'compress-png', 'compress-webp', 'compress-image-to-size',
  ],
  load: () => import('./view.tsx'),
});
