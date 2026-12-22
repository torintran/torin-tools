import { Sparkles } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'fancy-text-generator',
  groupKey: 'groups.text',
  keywords: ['unicode text', 'font generator', 'instagram fonts', 'stylish text', 'chữ kiểu', 'chữ đẹp'],
  icon: Sparkles,
  pages: [
    'bold-text-generator', 'italic-text-generator', 'cursive-text-generator', 'bubble-text-generator',
    'small-caps-generator', 'strikethrough-text-generator', 'upside-down-text-generator',
    'fancy-text-to-plain-text',
  ],
  load: () => import('./view.tsx'),
});
