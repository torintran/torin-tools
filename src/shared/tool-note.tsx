import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../i18n/context.tsx';

/** Technical notes stay one tap away instead of pushing the input below the fold on phones. */
export function ToolNote({ children }: { children: ReactNode }) {
  const t = useT();
  return <details className="tool-note">
    <summary><Info size={16} aria-hidden="true" />{t('common.technicalDetails')}</summary>
    <div className="tool-note-body">{children}</div>
  </details>;
}
