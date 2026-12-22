import { FileArchive } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'zip-files',
  groupKey: 'groups.files',
  keywords: ['zip', 'compress files', 'archive', 'nén tệp'],
  icon: FileArchive,
  pages: [
    'unzip-files', 'batch-rename-files',
  ],
  load: () => import('./view.tsx'),
});
