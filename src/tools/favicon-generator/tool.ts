import { AppWindow } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'favicon-generator',
  groupKey: 'groups.images',
  keywords: ['favicon', 'ico', 'apple touch icon'],
  icon: AppWindow,
  pages: [
    'image-to-ico', 'app-icon-generator',
  ],
  load: () => import('./view.tsx'),
});
