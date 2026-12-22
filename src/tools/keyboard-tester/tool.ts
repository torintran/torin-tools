import { Keyboard } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'keyboard-tester',
  groupKey: 'groups.developer',
  keywords: ['key test', 'keycode', 'event code', 'ghosting', 'bàn phím', 'thử phím'],
  icon: Keyboard,
  load: () => import('./view.tsx'),
});
