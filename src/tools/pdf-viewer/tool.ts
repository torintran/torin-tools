import { BookOpen } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'pdf-viewer',
  groupKey: 'groups.pdf',
  keywords: ['open pdf', 'read pdf', 'pdf reader', 'presentation', 'slideshow', 'đọc pdf', 'mở pdf', 'trình chiếu'],
  icon: BookOpen,
  load: () => import('./view.tsx'),
});
