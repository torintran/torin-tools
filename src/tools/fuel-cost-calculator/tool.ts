import { Fuel } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'fuel-cost-calculator',
  groupKey: 'groups.calculators',
  keywords: ['trip cost', 'gas', 'energy bill', 'kwh', 'xăng', 'tiền điện'],
  icon: Fuel,
  pages: [
    'electricity-cost-calculator',
  ],
  load: () => import('./view.tsx'),
});
