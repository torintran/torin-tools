import { Sigma } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'statistics-calculator',
  groupKey: 'groups.calculators',
  keywords: ['mean', 'median', 'mode', 'standard deviation', 'variance', 'average', 'percentile', 'trung bình', 'độ lệch chuẩn', 'toán'],
  icon: Sigma,
  pages: [
    'weighted-average-calculator', 'fraction-calculator', 'ratio-calculator', 'gcd-lcm-calculator',
    'prime-number-checker', 'factorial-calculator', 'exponent-calculator', 'logarithm-calculator',
    'modulo-calculator', 'quadratic-equation-solver', 'roman-numeral-converter', 'number-to-words',
    'amount-in-words', 'percentile-calculator', 'scientific-calculator',
  ],
  load: () => import('./view.tsx'),
});
