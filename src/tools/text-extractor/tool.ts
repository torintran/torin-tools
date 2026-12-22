import { TextSearch } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'text-extractor',
  groupKey: 'groups.text',
  keywords: ['extract', 'find in text', 'pull', 'trích xuất', 'lọc'],
  icon: TextSearch,
  pages: [
    'extract-emails', 'extract-urls', 'extract-phone-numbers', 'extract-numbers', 'extract-hashtags',
    'extract-mentions',
  ],
  load: () => import('./view.tsx'),
});
