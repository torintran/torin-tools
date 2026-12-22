import { Replace } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'find-and-replace',
  groupKey: 'groups.text',
  keywords: ['replace text', 'search and replace', 'regex replace', 'tìm và thay thế'],
  icon: Replace,
  load: () => import('./view.tsx'),
});
