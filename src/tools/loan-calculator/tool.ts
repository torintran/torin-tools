import { Landmark } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'loan-calculator',
  groupKey: 'groups.calculators',
  keywords: ['loan payment', 'emi', 'interest', 'amortization', 'vay', 'trả góp', 'lãi suất'],
  icon: Landmark,
  pages: [
    'mortgage-calculator', 'compound-interest-calculator', 'simple-interest-calculator', 'investment-calculator',
    'savings-goal-calculator', 'cagr-calculator', 'inflation-calculator', 'rule-of-72-calculator',
  ],
  load: () => import('./view.tsx'),
});
