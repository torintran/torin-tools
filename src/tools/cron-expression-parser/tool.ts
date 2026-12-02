import { CalendarClock } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'cron-expression-parser',
  nameKey: 'cron.name',
  groupKey: 'groups.converters',
  descriptionKey: 'cron.description',
  keywords: [
    'cron', 'crontab', 'cron expression', 'cron parser', 'cron schedule', 'next run', 'quartz', 'schedule', 'every 5 minutes',
    'lịch chạy', 'biểu thức cron', 'lần chạy tiếp theo',
  ],
  icon: CalendarClock,
  dataFlow: 'local',
  actions: { parse: 'cron.action.parse' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
