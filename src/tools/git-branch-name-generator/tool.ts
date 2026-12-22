import { GitBranch } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'git-branch-name-generator',
  groupKey: 'groups.developer',
  keywords: ['git', 'branch', 'commit message', 'tên nhánh', 'github'],
  icon: GitBranch,
  pages: [
    'conventional-commit-generator', 'github-url-parser',
  ],
  load: () => import('./view.tsx'),
});
