import { FileType2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'docx-converter',
  groupKey: 'groups.pdf',
  keywords: ['word', 'doc', 'chuyển word'],
  icon: FileType2,
  pages: [
    'docx-to-markdown', 'docx-to-text',
  ],
  load: () => import('./view.tsx'),
});
