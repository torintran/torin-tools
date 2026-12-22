import { Blend } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'css-gradient-generator',
  groupKey: 'groups.design',
  keywords: ['background', 'linear', 'radial', 'conic', 'màu nền', 'chuyển sắc'],
  icon: Blend,
  pages: [
    'mesh-gradient-generator', 'css-pattern-generator', 'noise-texture-generator', 'wave-generator',
  ],
  load: () => import('./view.tsx'),
});
