import { Braces } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'json-validator',
  groupKey: 'groups.developer',
  keywords: ['validate json', 'json tools', 'lint', 'kiểm tra json', 'so sánh json'],
  icon: Braces,
  pages: [
    'json-minifier', 'json-sort-keys', 'json-flatten', 'json-unflatten', 'json-diff', 'json-to-typescript',
    'json-schema-generator', 'json-to-sql', 'csv-to-sql',
  ],
  load: () => import('./view.tsx'),
});
