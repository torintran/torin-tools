import { DatabaseZap } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';

export default {
  id: 'sql-formatter',
  nameKey: 'sql.name',
  groupKey: 'groups.converters',
  descriptionKey: 'sql.description',
  keywords: [
    'sql', 'formatter', 'beautifier', 'pretty print', 'mysql', 'postgresql', 'postgres', 'sql server', 't-sql', 'sqlite',
    'oracle', 'pl/sql', 'bigquery', 'mariadb', 'query', 'định dạng sql', 'làm đẹp sql',
  ],
  icon: DatabaseZap,
  dataFlow: 'local',
  actions: { format: 'sql.action' },
  load: () => import('./view.tsx'),
} satisfies ToolDefinition;
