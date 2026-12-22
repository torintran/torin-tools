import { Lock } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'protect-pdf',
  groupKey: 'groups.pdf',
  keywords: ['password protect pdf', 'encrypt pdf', 'khóa pdf', 'mật khẩu pdf'],
  icon: Lock,
  pages: [
    'unlock-pdf', 'change-pdf-password',
  ],
  load: () => import('./view.tsx'),
});
