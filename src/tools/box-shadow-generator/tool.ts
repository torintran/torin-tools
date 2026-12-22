import { Square } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'box-shadow-generator',
  groupKey: 'groups.design',
  keywords: ['css shadow', 'drop shadow', 'depth', 'đổ bóng'],
  icon: Square,
  pages: [
    'text-shadow-generator', 'neumorphism-generator', 'glassmorphism-generator', 'neo-brutalism-generator', 'css-button-generator', 'border-radius-generator', 'css-blob-generator',
  ],
  load: () => import('./view.tsx'),
});
