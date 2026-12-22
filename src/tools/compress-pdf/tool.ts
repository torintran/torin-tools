import { FileDown } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'compress-pdf',
  groupKey: 'groups.pdf',
  keywords: ['reduce pdf size', 'shrink pdf', 'nén pdf', 'giảm dung lượng pdf'],
  icon: FileDown,
  pages: [
    'grayscale-pdf',
  ],
  load: () => import('./view.tsx'),
});
