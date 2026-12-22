import { FileImage } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'pdf-to-jpg',
  groupKey: 'groups.pdf',
  keywords: ['pdf to image', 'convert pdf', 'đổi pdf sang ảnh'],
  icon: FileImage,
  pages: [
    'pdf-to-png', 'pdf-to-webp', 'extract-images-from-pdf', 'pdf-to-long-image',
  ],
  load: () => import('./view.tsx'),
});
