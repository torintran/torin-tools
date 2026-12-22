import { Barcode } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'barcode-generator',
  groupKey: 'groups.generators',
  keywords: ['code 128', 'code 39', 'itf', 'mã vạch', 'product code'],
  icon: Barcode,
  pages: [
    'ean-barcode-generator', 'upc-barcode-generator',
  ],
  load: () => import('./view.tsx'),
});
