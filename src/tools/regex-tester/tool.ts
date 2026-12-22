import { Regex } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'regex-tester',
  nameKey: 'regex.name',
  groupKey: 'groups.developer',
  descriptionKey: 'regex.description',
  keywords: [
    'regex', 'regexp', 'regular expression', 'tester', 'pattern', 'match', 'replace', 'capture group', 'javascript regex',
    'biểu thức chính quy', 'kiểm tra regex', 'thay thế',
  ],
  icon: Regex,
  dataFlow: 'local',
  actions: { match: 'regex.action.match', replace: 'regex.action.replace' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
