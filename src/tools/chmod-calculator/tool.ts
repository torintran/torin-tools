import { FolderLock } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'chmod-calculator',
  groupKey: 'groups.developer',
  keywords: ['permissions', 'chmod 755', 'umask', 'linux', 'rwx', 'quyền tệp'],
  icon: FolderLock,
  load: () => import('./view.tsx'),
});
