import { Diff } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'image-compare',
  groupKey: 'groups.images',
  keywords: ['image diff', 'compare screenshots', 'so sánh ảnh'],
  icon: Diff,
  load: () => import('./view.tsx'),
});
