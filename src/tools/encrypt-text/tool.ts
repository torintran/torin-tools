import { LockKeyhole } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'encrypt-text',
  groupKey: 'groups.security',
  keywords: ['encrypt', 'decrypt', 'aes', 'password', 'secret message', 'mã hóa văn bản', 'giải mã'],
  icon: LockKeyhole,
  pages: [
    'decrypt-text',
  ],
  load: () => import('./view.tsx'),
});
