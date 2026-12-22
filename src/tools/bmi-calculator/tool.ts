import { HeartPulse } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'bmi-calculator',
  groupKey: 'groups.calculators',
  keywords: ['body mass index', 'health', 'fitness', 'chỉ số khối cơ thể', 'sức khỏe', 'calo'],
  icon: HeartPulse,
  pages: [
    'calorie-calculator', 'running-pace-calculator',
  ],
  load: () => import('./view.tsx'),
});
