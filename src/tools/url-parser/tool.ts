import { Link2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'url-parser',
  groupKey: 'groups.developer',
  keywords: ['parse url', 'query parameters', 'utm', 'tracking', 'phân tích url', 'tham số'],
  icon: Link2,
  pages: [
    'query-string-parser', 'query-string-builder', 'url-cleaner', 'utm-builder',
  ],
  load: () => import('./view.tsx'),
});
