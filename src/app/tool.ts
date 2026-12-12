import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { MessageKey } from '../i18n/messages/en.ts';

/** Tool views take no props: each keeps its own history with useToolHistory (app/history/react.ts). */
export type ToolViewProps = Record<never, never>;

/**
 * A preset page of a tool with its own URL, title and description, such as `/json-to-yaml/` for the
 * JSON ↔ YAML ↔ CSV converter. `options` are the tool's URL options this page starts from.
 */
export type ToolPage = {
  id: string;
  nameKey: MessageKey;
  descriptionKey: MessageKey;
  options: Readonly<Record<string, string>>;
};

export type ToolDefinition = {
  id: string;
  nameKey: MessageKey;
  groupKey: MessageKey;
  descriptionKey: MessageKey;
  keywords: readonly string[];
  icon: LucideIcon;
  dataFlow: 'local' | 'postman';
  actions: Readonly<Record<string, MessageKey>>;
  load: () => Promise<{ default: ComponentType<ToolViewProps> }>;
  pages?: readonly ToolPage[];
};
