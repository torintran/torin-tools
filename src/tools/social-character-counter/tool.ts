import { Hash } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'social-character-counter',
  groupKey: 'groups.text',
  keywords: ['twitter', 'x', 'instagram', 'linkedin', 'threads', 'caption', 'bio', 'mạng xã hội'],
  icon: Hash,
  pages: [
    'thread-splitter', 'line-break-formatter', 'hashtag-formatter',
  ],
  load: () => import('./view.tsx'),
});
