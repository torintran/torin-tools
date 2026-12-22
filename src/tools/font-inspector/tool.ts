import { Type } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'font-inspector',
  groupKey: 'groups.files',
  keywords: ['ttf', 'otf', 'woff2', 'typeface', 'glyph', 'phông chữ', 'font tiếng việt'],
  icon: Type,
  pages: [
    'font-previewer',
  ],
  load: () => import('./view.tsx'),
});
