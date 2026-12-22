import { EyeOff } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'redact-image',
  groupKey: 'groups.images',
  keywords: ['hide', 'censor', 'black out', 'che ảnh'],
  icon: EyeOff,
  pages: [
    'blur-part-of-image', 'pixelate-part-of-image',
  ],
  load: () => import('./view.tsx'),
});
