import { BriefcaseBusiness } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'profit-margin-calculator',
  groupKey: 'groups.calculators',
  keywords: ['margin', 'profit', 'business', 'marketing', 'lợi nhuận', 'kinh doanh', 'quảng cáo'],
  icon: BriefcaseBusiness,
  pages: [
    'markup-calculator', 'break-even-calculator', 'roi-calculator', 'roas-calculator', 'cpm-calculator',
    'cpc-calculator', 'ctr-calculator', 'conversion-rate-calculator', 'commission-calculator',
    'salary-calculator', 'freelance-rate-calculator', 'billable-hours-calculator', 'revenue-calculator',
  ],
  load: () => import('./view.tsx'),
});
