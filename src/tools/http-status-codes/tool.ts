import { BookText } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'http-status-codes',
  groupKey: 'groups.developer',
  keywords: ['http', '404', '500', 'reference', 'tra cứu', 'mã trạng thái'],
  icon: BookText,
  pages: [
    'http-headers', 'mime-types', 'ascii-table',
  ],
  load: () => import('./view.tsx'),
});
