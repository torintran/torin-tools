import { KeySquare } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'key-pair-generator',
  groupKey: 'groups.security',
  keywords: ['public key', 'private key', 'pem', 'rsa', 'ecdsa', 'ed25519', 'openssh', 'khóa công khai'],
  icon: KeySquare,
  pages: [
    'rsa-key-generator', 'ssh-key-generator',
  ],
  load: () => import('./view.tsx'),
});
