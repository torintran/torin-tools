import { EyeOff } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'text-redactor',
  groupKey: 'groups.security',
  keywords: ['redact', 'mask', 'anonymize', 'pii', 'che thông tin', 'ẩn dữ liệu'],
  icon: EyeOff,
  load: () => import('./view.tsx'),
});
