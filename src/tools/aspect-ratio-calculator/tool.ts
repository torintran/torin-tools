import { Proportions } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'aspect-ratio-calculator',
  groupKey: 'groups.calculators',
  keywords: ['16:9', 'resize', 'dimensions', 'screen', 'tỷ lệ khung hình', 'kích thước'],
  icon: Proportions,
  pages: [
    'print-size-calculator', 'px-to-rem-converter', 'pixel-density-calculator',
  ],
  load: () => import('./view.tsx'),
});
