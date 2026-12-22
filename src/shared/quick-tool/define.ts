import type { LucideIcon } from 'lucide-react';
import type { ToolDefinition } from '../../app/tool.ts';
import type { EntryId } from '../../i18n/messages/entries.ts';
import type { MessageKey } from '../../i18n/messages/en.ts';

const nameKey = (id: EntryId) => ('entry.' + id) as MessageKey;
const descriptionKey = (id: EntryId) => ('entry.' + id + '.description') as MessageKey;

/**
 * Catalog entry of a quick tool. `pages` are its other modes: each ID is a mode in modes.ts, a page URL
 * and a name/description in i18n/messages/entries.ts. tests/quick-tools.test.ts checks the three match.
 */
export function quickTool({ id, pages = [], ...rest }: {
  id: EntryId;
  groupKey: MessageKey;
  keywords: readonly string[];
  icon: LucideIcon;
  pages?: readonly EntryId[];
  load: ToolDefinition['load'];
}): ToolDefinition {
  return {
    ...rest,
    id,
    nameKey: nameKey(id),
    descriptionKey: descriptionKey(id),
    dataFlow: 'local',
    actions: Object.fromEntries([id, ...pages].map((mode) => [mode, nameKey(mode)])),
    pages: pages.map((mode) => ({ id: mode, nameKey: nameKey(mode), descriptionKey: descriptionKey(mode), options: { mode } })),
  };
}

export { nameKey as entryNameKey, descriptionKey as entryDescriptionKey };
