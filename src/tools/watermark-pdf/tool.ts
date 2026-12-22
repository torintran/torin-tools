import { Stamp } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'watermark-pdf',
  groupKey: 'groups.pdf',
  keywords: ['stamp pdf', 'page numbers', 'header', 'footer', 'đóng dấu pdf', 'đánh số trang'],
  icon: Stamp,
  pages: [
    'add-page-numbers-to-pdf', 'add-header-footer-to-pdf', 'bates-numbering',
  ],
  load: () => import('./view.tsx'),
});
