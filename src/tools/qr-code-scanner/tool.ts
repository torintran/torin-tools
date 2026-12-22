import { ScanLine } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'qr-code-scanner',
  groupKey: 'groups.images',
  keywords: ['read qr', 'decode qr', 'quét mã qr'],
  icon: ScanLine,
  load: () => import('./view.tsx'),
});
