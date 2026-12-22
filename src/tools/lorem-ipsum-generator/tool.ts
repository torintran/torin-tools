import { Pilcrow } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'lorem-ipsum-generator',
  groupKey: 'groups.generators',
  keywords: ['placeholder text', 'dummy text', 'filler', 'văn bản mẫu'],
  icon: Pilcrow,
  load: () => import('./view.tsx'),
});
