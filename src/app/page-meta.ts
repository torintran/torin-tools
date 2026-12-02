import { BookOpen, Download, Info, LayoutGrid, type LucideIcon } from 'lucide-react';
import type { MessageKey } from '../i18n/messages/en.ts';

/** App pages that are not tools. Plain data so the build-time prerender can read it too. */
export const appPageMeta = {
  tools: { nameKey: 'app.nav.tools', icon: LayoutGrid, descriptionKey: 'app.nav.toolsDesc' },
  'cheat-sheets': { nameKey: 'app.nav.cheatSheets', icon: BookOpen, descriptionKey: 'app.nav.cheatSheetsDesc' },
  downloads: { nameKey: 'app.nav.downloads', icon: Download, descriptionKey: 'app.nav.downloadsDesc' },
  about: { nameKey: 'app.nav.about', icon: Info, descriptionKey: 'app.nav.aboutDesc' },
} as const satisfies Record<string, { nameKey: MessageKey; icon: LucideIcon; descriptionKey: MessageKey }>;
