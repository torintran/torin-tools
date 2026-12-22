import { WholeWord } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'passphrase-generator',
  groupKey: 'groups.security',
  keywords: ['diceware', 'memorable password', 'words', 'cụm mật khẩu'],
  icon: WholeWord,
  load: () => import('./view.tsx'),
});
