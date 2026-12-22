import { FileSearch2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'pdf-inspector',
  groupKey: 'groups.pdf',
  keywords: ['pdf properties', 'metadata', 'fonts', 'thông tin pdf'],
  icon: FileSearch2,
  pages: [
    'edit-pdf-metadata', 'remove-pdf-metadata', 'pdf-page-counter', 'extract-pdf-attachments', 'flatten-pdf',
  ],
  load: () => import('./view.tsx'),
});
