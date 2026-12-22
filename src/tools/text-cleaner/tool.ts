import { ListFilter } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'text-cleaner',
  groupKey: 'groups.text',
  keywords: ['clean text', 'lines', 'dedupe', 'unique lines', 'làm sạch văn bản', 'sắp xếp', 'xóa dòng trùng'],
  icon: ListFilter,
  pages: [
    'sort-lines', 'remove-duplicate-lines', 'remove-empty-lines', 'remove-extra-spaces', 'trim-whitespace',
    'reverse-lines', 'shuffle-lines', 'line-numbers', 'smart-quotes-to-straight', 'strip-html-tags',
  ],
  load: () => import('./view.tsx'),
});
