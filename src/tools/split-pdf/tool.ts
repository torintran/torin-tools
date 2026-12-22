import { Split } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'split-pdf',
  groupKey: 'groups.pdf',
  keywords: ['separate pdf', 'tách pdf', 'chia pdf'],
  icon: Split,
  pages: [
    'extract-pdf-pages', 'delete-pdf-pages', 'delete-blank-pdf-pages',
  ],
  load: () => import('./view.tsx'),
});
