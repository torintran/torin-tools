import { Columns2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'merge-images',
  groupKey: 'groups.images',
  keywords: ['combine', 'join', 'collage', 'ghép ảnh'],
  icon: Columns2,
  pages: [
    'split-image', 'contact-sheet-maker', 'sprite-sheet-generator', 'stitch-screenshots',
  ],
  load: () => import('./view.tsx'),
});
