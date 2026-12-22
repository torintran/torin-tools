import { LayoutGrid } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'pdf-page-layout',
  groupKey: 'groups.pdf',
  keywords: ['n-up', 'booklet', 'pages per sheet', 'in nhiều trang'],
  icon: LayoutGrid,
  pages: [
    'pdf-booklet-maker', 'resize-pdf-pages', 'add-margins-to-pdf', 'crop-pdf',
  ],
  load: () => import('./view.tsx'),
});
