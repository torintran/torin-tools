import { Ruler } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'unit-converter',
  groupKey: 'groups.converters',
  keywords: ['convert units', 'metric', 'imperial', 'cm to inch', 'kg to lbs', 'miles to km', 'đổi đơn vị'],
  icon: Ruler,
  pages: [
    'length-converter', 'weight-converter', 'area-converter', 'volume-converter', 'speed-converter',
    'data-size-converter', 'time-converter', 'pressure-converter', 'energy-converter', 'power-converter',
    'angle-converter',
  ],
  load: () => import('./view.tsx'),
});
