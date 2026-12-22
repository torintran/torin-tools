import { FileSearch } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'video-inspector',
  groupKey: 'groups.video',
  keywords: ['codec', 'fps', 'resolution', 'thông tin video'],
  icon: FileSearch,
  load: () => import('./view.tsx'),
});
