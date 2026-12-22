import { ImagePlus } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-to-pdf',
  groupKey: 'groups.pdf',
  keywords: ['images to pdf', 'photo to pdf', 'ảnh sang pdf'],
  icon: ImagePlus,
  pages: [
    'jpg-to-pdf', 'png-to-pdf',
  ],
  load: () => import('./view.tsx'),
});
