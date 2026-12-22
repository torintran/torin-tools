import { CalendarDays } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'date-difference-calculator',
  groupKey: 'groups.calculators',
  keywords: ['days between dates', 'date calculator', 'how many days', 'khoảng cách ngày', 'tính ngày', 'tuổi'],
  icon: CalendarDays,
  pages: [
    'add-days-calculator', 'age-calculator', 'working-days-calculator', 'week-number-calculator',
    'time-duration-calculator',
  ],
  load: () => import('./view.tsx'),
});
