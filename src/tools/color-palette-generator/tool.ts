import { SwatchBook } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'color-palette-generator',
  groupKey: 'groups.design',
  keywords: ['color scheme', 'harmony', 'bảng màu', 'phối màu', 'wcag'],
  icon: SwatchBook,
  pages: [
    'contrast-checker', 'tint-shade-generator', 'color-blindness-simulator',
  ],
  load: () => import('./view.tsx'),
});
