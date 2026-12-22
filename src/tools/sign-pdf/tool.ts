import { PenLine } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'sign-pdf',
  groupKey: 'groups.pdf',
  keywords: ['signature', 'e-sign', 'ký pdf', 'chữ ký'],
  icon: PenLine,
  pages: [
    'add-text-to-pdf', 'add-image-to-pdf', 'highlight-pdf', 'redact-pdf',
  ],
  load: () => import('./view.tsx'),
});
