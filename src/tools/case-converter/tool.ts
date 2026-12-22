import { CaseSensitive } from 'lucide-react';
import type { ToolDefinition, ToolPage } from '../../app/tool.ts';
import { entryDescriptionKey, entryNameKey } from '../../shared/quick-tool/define.ts';
import type { EntryId } from '../../i18n/messages/entries.ts';

const page = (id: EntryId, options: Readonly<Record<string, string>>): ToolPage => ({ id, nameKey: entryNameKey(id), descriptionKey: entryDescriptionKey(id), options });
/** One page per naming style, such as /snake-case-converter/, that opens on that style. */
const casePages = ([
  ['uppercase-converter', 'upper'], ['lowercase-converter', 'lower'], ['title-case-converter', 'title'], ['sentence-case-converter', 'sentence'], ['camel-case-converter', 'camel'], ['pascal-case-converter', 'pascal'],
  ['snake-case-converter', 'snake'], ['kebab-case-converter', 'kebab'], ['constant-case-converter', 'constant'], ['dot-case-converter', 'dot'], ['path-case-converter', 'path'],
] as const).map(([id, name]) => page(id, { mode: 'case', case: name }));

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
  pages: [...casePages, page('slug-generator', { mode: 'slug' })],
} satisfies ToolDefinition;
