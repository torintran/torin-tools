import { ScanSearch } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'unicode-inspector',
  groupKey: 'groups.text',
  keywords: ['invisible characters', 'zero width', 'nbsp', 'code point', 'utf-8 bytes', 'ký tự ẩn', 'khoảng trắng'],
  icon: ScanSearch,
  pages: [
    'whitespace-visualizer',
  ],
  load: () => import('./view.tsx'),
});
