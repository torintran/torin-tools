import { Binary } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'number-base-converter',
  nameKey: 'base.name',
  groupKey: 'groups.converters',
  descriptionKey: 'base.description',
  keywords: [
    'hex to decimal', 'decimal to hex', 'binary to decimal', 'decimal to binary', 'hex to binary', 'octal', 'base converter',
    'radix', 'twos complement', 'bigint', 'nhị phân', 'thập lục phân', 'thập phân', 'đổi cơ số',
  ],
  icon: Binary,
  dataFlow: 'local',
  actions: { convert: 'base.action' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
