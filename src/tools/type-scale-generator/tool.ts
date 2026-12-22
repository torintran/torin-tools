import { ALargeSmall } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'type-scale-generator',
  groupKey: 'groups.design',
  keywords: ['typography', 'font size', 'font pair', 'font stack', 'fluid', 'modular scale', 'cỡ chữ'],
  icon: ALargeSmall,
  pages: [
    'clamp-generator', 'spacing-scale-generator', 'grid-calculator', 'golden-ratio-calculator', 'font-pairing',
  ],
  load: () => import('./view.tsx'),
});
