import { Percent } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'percentage-calculator',
  groupKey: 'groups.calculators',
  keywords: ['percent', 'percent of', 'phần trăm', 'giảm giá', 'thuế', 'tỷ lệ phần trăm'],
  icon: Percent,
  pages: [
    'percentage-change-calculator', 'discount-calculator', 'tip-calculator', 'vat-calculator',
    'unit-price-calculator',
  ],
  load: () => import('./view.tsx'),
});
