import { Table } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'csv-cleaner',
  groupKey: 'groups.developer',
  keywords: ['csv', 'tsv', 'spreadsheet', 'excel', 'bảng tính', 'làm sạch csv'],
  icon: Table,
  pages: [
    'csv-analyzer', 'csv-validator', 'csv-duplicate-finder', 'csv-missing-values', 'csv-sort-filter', 'csv-split-column', 'csv-merge-columns', 'csv-delimiter-converter', 'csv-to-tsv', 'tsv-to-csv', 'csv-to-markdown-table', 'csv-chart-maker',
  ],
  load: () => import('./view.tsx'),
});
