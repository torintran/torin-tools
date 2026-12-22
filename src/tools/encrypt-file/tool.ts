import { FileLock2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'encrypt-file',
  groupKey: 'groups.files',
  keywords: ['aes', 'password protect', 'mã hóa tệp'],
  icon: FileLock2,
  pages: [
    'decrypt-file',
  ],
  load: () => import('./view.tsx'),
});
