import { ListOrdered } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'organize-pdf',
  groupKey: 'groups.pdf',
  keywords: ['reorder pages', 'sort pdf', 'sắp xếp trang pdf'],
  icon: ListOrdered,
  pages: [
    'rotate-pdf', 'reverse-pdf',
  ],
  load: () => import('./view.tsx'),
});
