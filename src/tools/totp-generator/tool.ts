import { Timer } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'totp-generator',
  groupKey: 'groups.security',
  keywords: ['2fa', 'otp', 'authenticator', 'mfa', 'one-time code', 'mã xác thực'],
  icon: Timer,
  load: () => import('./view.tsx'),
});
