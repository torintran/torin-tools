import { Code } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'html-entities',
  nameKey: 'entities.name',
  groupKey: 'groups.encoding',
  descriptionKey: 'entities.description',
  keywords: [
    'html entities', 'html encode', 'html decode', 'escape html', 'unescape', 'character reference', '&amp;', '&nbsp;',
    'mã hóa html', 'giải mã html', 'ký tự đặc biệt',
  ],
  icon: Code,
  dataFlow: 'local',
  actions: { encode: 'entities.action.encode', decode: 'entities.action.decode' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
