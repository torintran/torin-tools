import { CaseSensitive } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'case-converter',
  nameKey: 'case.name',
  groupKey: 'groups.text',
  descriptionKey: 'case.description',
  keywords: [
    'case converter', 'camelcase', 'pascalcase', 'snake_case', 'kebab-case', 'constant case', 'title case', 'uppercase',
    'lowercase', 'slug', 'slugify', 'url slug', 'chữ hoa', 'chữ thường', 'bỏ dấu', 'tạo slug',
  ],
  icon: CaseSensitive,
  dataFlow: 'local',
  actions: { case: 'case.mode.case', slug: 'case.mode.slug' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
