import { Eraser } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'remove-white-background',
  groupKey: 'groups.images',
  keywords: ['transparent background', 'xóa nền'],
  icon: Eraser,
  pages: [
    'green-screen-remover', 'signature-extractor',
  ],
  load: () => import('./view.tsx'),
});
