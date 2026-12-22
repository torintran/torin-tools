import { Network } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'subnet-calculator',
  groupKey: 'groups.network',
  keywords: ['cidr', 'netmask', 'subnet mask', 'ip range', 'broadcast', 'chia mạng', 'địa chỉ ip'],
  icon: Network,
  pages: [
    'subnet-splitter', 'ip-range-to-cidr', 'ip-address-converter', 'ipv6-calculator',
  ],
  load: () => import('./view.tsx'),
});
