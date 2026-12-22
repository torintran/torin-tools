import { AppWindow } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'html-playground',
  groupKey: 'groups.developer',
  keywords: ['html editor', 'live preview', 'css', 'sandbox', 'thử html'],
  icon: AppWindow,
  pages: [
    'css-playground',
  ],
  load: () => import('./view.tsx'),
});
