import { FileSearch } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'file-inspector',
  groupKey: 'groups.files',
  keywords: ['mime type', 'magic number', 'hex dump', 'loại tệp'],
  icon: FileSearch,
  pages: [
    'hex-viewer', 'duplicate-file-finder', 'compare-files', 'file-size-analyzer',
  ],
  load: () => import('./view.tsx'),
});
