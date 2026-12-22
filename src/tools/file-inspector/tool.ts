import { FileSearch } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'file-inspector',
  groupKey: 'groups.files',
  keywords: ['mime type', 'magic number', 'hex dump', 'directory tree', 'folder size', 'cây thư mục', 'loại tệp'],
  icon: FileSearch,
  pages: [
    'hex-viewer', 'duplicate-file-finder', 'compare-files', 'file-size-analyzer', 'folder-inspector',
  ],
  load: () => import('./view.tsx'),
});
