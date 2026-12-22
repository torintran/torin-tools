import { Timer } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'stopwatch',
  groupKey: 'groups.calculators',
  keywords: ['timer', 'clock', 'lap', 'pomodoro', 'countdown', 'bấm giờ', 'hẹn giờ', 'đếm ngược'],
  icon: Timer,
  pages: [
    'countdown-timer', 'pomodoro-timer',
  ],
  load: () => import('./view.tsx'),
});
