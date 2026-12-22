import { Info } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'exif-viewer',
  groupKey: 'groups.images',
  keywords: ['metadata', 'camera', 'gps', 'thông tin ảnh'],
  icon: Info,
  pages: [
    'remove-exif-data', 'image-dimensions-checker',
  ],
  load: () => import('./view.tsx'),
});
