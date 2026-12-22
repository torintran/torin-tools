import { GitCompare } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'semver-calculator',
  groupKey: 'groups.developer',
  keywords: ['semantic versioning', 'version compare', 'bump version', 'so sánh phiên bản'],
  icon: GitCompare,
  load: () => import('./view.tsx'),
});
