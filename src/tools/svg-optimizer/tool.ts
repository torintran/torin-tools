import { Spline } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'svg-optimizer',
  groupKey: 'groups.design',
  keywords: ['svgo', 'minify svg', 'vector', 'rút gọn svg'],
  icon: Spline,
  pages: [
    'svg-to-png', 'svg-inspector', 'svg-to-data-uri', 'svg-to-jsx',
  ],
  load: () => import('./view.tsx'),
});
