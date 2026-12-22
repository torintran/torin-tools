import { Image } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'placeholder-image-generator',
  groupKey: 'groups.design',
  keywords: ['dummy image', 'mockup', 'open graph', 'social card', 'avatar', 'ảnh giữ chỗ'],
  icon: Image,
  pages: [
    'text-favicon-generator', 'code-to-image', 'og-image-maker',
  ],
  load: () => import('./view.tsx'),
});
