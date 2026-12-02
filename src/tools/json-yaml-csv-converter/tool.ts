import { FileJson } from 'lucide-react';
import type { ToolDefinition, ToolPage } from '../../app/tool.ts';
import type { MessageKey } from '../../i18n/messages/en.ts';

const directions = [['json', 'yaml'], ['yaml', 'json'], ['json', 'csv'], ['csv', 'json'], ['yaml', 'csv'], ['csv', 'yaml']] as const;

/** One page per direction, such as /json-to-yaml/, so each search phrase has its own page. */
export const directionPages: ToolPage[] = directions.map(([from, to]) => ({
  id: from + '-to-' + to,
  nameKey: ('convert.page.' + from + 'To' + to[0].toUpperCase() + to.slice(1)) as MessageKey,
  descriptionKey: ('convert.page.' + from + 'To' + to[0].toUpperCase() + to.slice(1) + '.description') as MessageKey,
  options: { from, to },
}));

export default {
  id: 'json-yaml-csv-converter',
  nameKey: 'convert.name',
  groupKey: 'groups.converters',
  descriptionKey: 'convert.description',
  keywords: [
    'json to yaml', 'yaml to json', 'json to csv', 'csv to json', 'yaml to csv', 'csv to yaml', 'converter', 'yml', 'excel',
    'chuyển json sang yaml', 'chuyển csv sang json', 'chuyển đổi',
  ],
  icon: FileJson,
  dataFlow: 'local',
  actions: { convert: 'convert.action' },
  load: () => import('./view.tsx'),
  pages: directionPages,
} satisfies ToolDefinition;
