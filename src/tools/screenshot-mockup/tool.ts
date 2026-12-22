import { Monitor } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'screenshot-mockup',
  groupKey: 'groups.images',
  keywords: ['browser frame', 'device frame', 'khung ảnh màn hình'],
  icon: Monitor,
  pages: [
    'macos-window-mockup', 'windows-window-mockup', 'phone-mockup', 'laptop-mockup', 'screenshot-background',
  ],
  load: () => import('./view.tsx'),
});
