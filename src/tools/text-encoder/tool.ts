import { Binary } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'text-encoder',
  groupKey: 'groups.encoding',
  keywords: ['encode text', 'decode text', 'ascii', 'utf-8', 'mã hóa văn bản', 'nhị phân'],
  icon: Binary,
  pages: [
    'text-to-hex', 'hex-to-text', 'text-to-binary', 'binary-to-text', 'text-to-octal', 'octal-to-text',
    'text-to-ascii', 'ascii-to-text', 'text-to-unicode', 'unicode-to-text', 'base32-encoder', 'base32-decoder',
    'unicode-escape', 'unicode-unescape', 'json-escape', 'json-unescape', 'regex-escape', 'rot13',
    'morse-code-translator', 'morse-code-decoder',
  ],
  load: () => import('./view.tsx'),
});
