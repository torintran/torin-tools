import { DatabaseZap } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'sql-in-clause-generator',
  groupKey: 'groups.developer',
  keywords: ['sql in', 'where in', 'list to sql', 'danh sách sql'],
  icon: DatabaseZap,
  pages: [
    'sql-minifier',
  ],
  load: () => import('./view.tsx'),
});
