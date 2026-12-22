import { Combine } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'merge-pdf',
  groupKey: 'groups.pdf',
  keywords: ['join pdf', 'combine pdf', 'ghép pdf', 'gộp pdf'],
  icon: Combine,
  pages: [
    'interleave-pdf',
  ],
  load: () => import('./view.tsx'),
});
