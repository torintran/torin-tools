import { Wifi } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'wifi-qr-code-generator',
  groupKey: 'groups.generators',
  keywords: ['qr wifi', 'wpa', 'share wifi', 'mã qr wifi'],
  icon: Wifi,
  pages: [
    'vcard-qr-code-generator', 'email-qr-code-generator', 'sms-qr-code-generator', 'event-qr-code-generator', 'location-qr-code-generator',
  ],
  load: () => import('./view.tsx'),
});
