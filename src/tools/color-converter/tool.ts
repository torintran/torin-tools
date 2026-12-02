import { Palette } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'color-converter',
  nameKey: 'color.name',
  groupKey: 'groups.converters',
  descriptionKey: 'color.description',
  keywords: [
    'color converter', 'hex to rgb', 'rgb to hex', 'hsl', 'hwb', 'oklch', 'cmyk', 'color picker', 'contrast checker', 'wcag',
    'đổi màu', 'mã màu', 'chọn màu', 'độ tương phản',
  ],
  icon: Palette,
  dataFlow: 'local',
  actions: { convert: 'color.action' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
