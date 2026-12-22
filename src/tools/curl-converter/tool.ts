import { Terminal } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'curl-converter',
  groupKey: 'groups.developer',
  keywords: ['curl', 'fetch', 'axios', 'httpie', 'python requests', 'http request'],
  icon: Terminal,
  pages: [
    'curl-to-fetch', 'curl-to-axios', 'curl-to-python', 'curl-to-httpie', 'curl-command-generator',
  ],
  load: () => import('./view.tsx'),
});
