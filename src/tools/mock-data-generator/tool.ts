import { Database } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'mock-data-generator',
  groupKey: 'groups.developer',
  keywords: ['fake data', 'test data', 'sample data', 'seed', 'dữ liệu mẫu', 'dữ liệu giả'],
  icon: Database,
  pages: [
    'mock-json-generator', 'mock-csv-generator', 'random-name-generator',
  ],
  load: () => import('./view.tsx'),
});
