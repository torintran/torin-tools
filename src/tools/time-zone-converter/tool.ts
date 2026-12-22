import { Globe } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'time-zone-converter',
  groupKey: 'groups.converters',
  keywords: ['timezone', 'utc', 'gmt', 'world time', 'meeting', 'múi giờ', 'giờ thế giới'],
  icon: Globe,
  pages: [
    'world-clock', 'iso-8601-formatter', 'relative-time-calculator',
  ],
  load: () => import('./view.tsx'),
});
