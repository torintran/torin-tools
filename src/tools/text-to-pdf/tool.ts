import { Printer } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'text-to-pdf',
  groupKey: 'groups.pdf',
  keywords: ['convert to pdf', 'print to pdf', 'word to pdf', 'docx to pdf', 'chuyển sang pdf', 'đổi word sang pdf'],
  icon: Printer,
  pages: ['markdown-to-pdf', 'html-to-pdf', 'docx-to-pdf'],
  load: () => import('./view.tsx'),
});
