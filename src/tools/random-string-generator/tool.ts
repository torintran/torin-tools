import { Dices } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'random-string-generator',
  groupKey: 'groups.generators',
  keywords: ['random', 'token', 'api key', 'nano id', 'ngẫu nhiên', 'chuỗi ngẫu nhiên', 'bốc thăm'],
  icon: Dices,
  pages: [
    'nanoid-generator', 'random-hex-generator', 'random-base64-generator', 'secret-key-generator',
    'pin-generator', 'random-number-generator', 'random-picker', 'dice-roller', 'coin-flip',
    'random-color-generator',
  ],
  load: () => import('./view.tsx'),
});
