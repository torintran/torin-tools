import { FileText } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'pdf-to-text',
  groupKey: 'groups.pdf',
  keywords: ['extract text', 'copy text from pdf', 'lấy chữ từ pdf'],
  icon: FileText,
  pages: [
    'pdf-to-markdown', 'pdf-word-counter', 'compare-pdf',
  ],
  load: () => import('./view.tsx'),
});
