import { MonitorSmartphone } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'browser-info',
  groupKey: 'groups.developer',
  keywords: ['screen size', 'viewport', 'my browser', 'os', 'device', 'trình duyệt', 'màn hình'],
  icon: MonitorSmartphone,
  pages: [
    'user-agent-parser',
  ],
  load: () => import('./view.tsx'),
});
