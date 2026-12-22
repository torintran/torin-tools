import { Pipette } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-color-extractor',
  groupKey: 'groups.images',
  keywords: ['palette from image', 'dominant color', 'lấy màu từ ảnh'],
  icon: Pipette,
  pages: [
    'image-to-ascii-art',
  ],
  load: () => import('./view.tsx'),
});
