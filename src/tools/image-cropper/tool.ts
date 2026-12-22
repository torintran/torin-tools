import { Crop } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-cropper',
  groupKey: 'groups.images',
  keywords: ['crop', 'cut', 'trim', 'cắt ảnh'],
  icon: Crop,
  pages: [
    'rotate-image', 'flip-image', 'circle-crop-image', 'round-image-corners', 'add-border-to-image', 'square-image', 'trim-image',
  ],
  load: () => import('./view.tsx'),
});
