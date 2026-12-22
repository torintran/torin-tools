import { FolderGit2 } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'gitignore-generator',
  groupKey: 'groups.developer',
  keywords: ['gitignore', 'git', 'ignore file', 'template', 'bỏ qua tệp'],
  icon: FolderGit2,
  load: () => import('./view.tsx'),
});
