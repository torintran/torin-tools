import { CodeXml } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'html-formatter',
  groupKey: 'groups.developer',
  keywords: ['beautify', 'pretty print', 'minify', 'html', 'css', 'javascript', 'xml', 'yaml', 'định dạng mã'],
  icon: CodeXml,
  pages: [
    'html-minifier', 'css-formatter', 'css-minifier', 'javascript-formatter', 'xml-formatter', 'xml-minifier', 'xml-validator', 'yaml-formatter',
  ],
  load: () => import('./view.tsx'),
});
