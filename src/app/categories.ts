import { ArrowLeftRight, AudioLines, Binary, Calculator, Clapperboard, Code, Dices, FileCog, FileText, ImageIcon, Network, Palette, ReceiptText, ShieldCheck, Type, type LucideIcon } from 'lucide-react';
import type { MessageKey } from '../i18n/messages/en.ts';

/**
 * Tool categories in menu order. `id` is the category page's URL (`/text-tools/`). Plain data so the
 * build-time prerender can read it too; a tool joins a category through its `groupKey`.
 */
export const categories = [
  { id: 'text-tools', groupKey: 'groups.text', nameKey: 'groups.text.page', descriptionKey: 'groups.text.description', icon: Type },
  { id: 'developer-tools', groupKey: 'groups.developer', nameKey: 'groups.developer.page', descriptionKey: 'groups.developer.description', icon: Code },
  { id: 'encoding-tools', groupKey: 'groups.encoding', nameKey: 'groups.encoding.page', descriptionKey: 'groups.encoding.description', icon: Binary },
  { id: 'calculators', groupKey: 'groups.calculators', nameKey: 'groups.calculators.page', descriptionKey: 'groups.calculators.description', icon: Calculator },
  { id: 'converters', groupKey: 'groups.converters', nameKey: 'groups.converters.page', descriptionKey: 'groups.converters.description', icon: ArrowLeftRight },
  { id: 'generators', groupKey: 'groups.generators', nameKey: 'groups.generators.page', descriptionKey: 'groups.generators.description', icon: Dices },
  { id: 'pdf-tools', groupKey: 'groups.pdf', nameKey: 'groups.pdf.page', descriptionKey: 'groups.pdf.description', icon: FileText },
  { id: 'image-tools', groupKey: 'groups.images', nameKey: 'groups.images.page', descriptionKey: 'groups.images.description', icon: ImageIcon },
  { id: 'audio-tools', groupKey: 'groups.audio', nameKey: 'groups.audio.page', descriptionKey: 'groups.audio.description', icon: AudioLines },
  { id: 'video-tools', groupKey: 'groups.video', nameKey: 'groups.video.page', descriptionKey: 'groups.video.description', icon: Clapperboard },
  { id: 'file-tools', groupKey: 'groups.files', nameKey: 'groups.files.page', descriptionKey: 'groups.files.description', icon: FileCog },
  { id: 'design-tools', groupKey: 'groups.design', nameKey: 'groups.design.page', descriptionKey: 'groups.design.description', icon: Palette },
  { id: 'business-tools', groupKey: 'groups.business', nameKey: 'groups.business.page', descriptionKey: 'groups.business.description', icon: ReceiptText },
  { id: 'security-tools', groupKey: 'groups.security', nameKey: 'groups.security.page', descriptionKey: 'groups.security.description', icon: ShieldCheck },
  { id: 'network-tools', groupKey: 'groups.network', nameKey: 'groups.network.page', descriptionKey: 'groups.network.description', icon: Network },
] as const satisfies readonly { id: string; groupKey: MessageKey; nameKey: MessageKey; descriptionKey: MessageKey; icon: LucideIcon }[];

export type Category = typeof categories[number];
export const categoryForRoute = (id: string): Category | undefined => categories.find((category) => category.id === id);
