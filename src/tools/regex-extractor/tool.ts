import { Regex } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'regex-extractor',
  groupKey: 'groups.developer',
  keywords: ['regex', 'extract', 'split', 'pattern', 'biểu thức chính quy', 'trích xuất'],
  icon: Regex,
  pages: [
    'regex-splitter', 'regex-library',
  ],
  load: () => import('./view.tsx'),
});
