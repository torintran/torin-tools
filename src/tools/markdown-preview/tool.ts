import { FileText } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'markdown-preview',
  groupKey: 'groups.text',
  keywords: ['markdown', 'md', 'readme', 'editor', 'commonmark', 'gfm', 'xem markdown'],
  icon: FileText,
  pages: [
    'markdown-to-html', 'html-to-markdown', 'markdown-table-of-contents', 'markdown-link-extractor', 'markdown-formatter',
  ],
  load: () => import('./view.tsx'),
});
