import { Button, TextInput } from '@mantine/core';
import { Copy } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../i18n/context.tsx';
import type { useClipboard } from './use-clipboard.ts';

export type ValueRow = {
  id: string;
  /** Plain text label; also names the row's copy button ("Copy SHA-256"). */
  label: string;
  value: string;
  /** Small marker after the label, such as "Legacy" or "Match". */
  badge?: ReactNode;
  highlight?: boolean;
};

/** Read-only label → value rows, each with its own copy button. */
export function ValueRows({ rows, label, clipboard, className, onCopy }: {
  rows: readonly ValueRow[];
  label: string;
  clipboard: ReturnType<typeof useClipboard>;
  className?: string;
  /** Called after a row is copied, for example to keep the result in history. */
  onCopy?: (row: ValueRow) => void;
}) {
  const t = useT();
  return <ul className={'date-time-results value-rows' + (className ? ' ' + className : '')} aria-label={label}>
    {rows.map((row) => <li key={row.id} data-highlight={row.highlight || undefined}>
      <span className="date-time-label">{row.label}{row.badge}</span>
      <div className="date-time-value">
        <TextInput readOnly value={row.value} aria-label={row.label} classNames={{ input: 'mono-input' }} />
        <Button type="button" variant="subtle" className="chrome-icon copy-icon" disabled={!row.value}
          aria-label={t('common.copyValue', { label: row.label })}
          onClick={() => { void clipboard.copy(row.value); onCopy?.(row); }}>
          <Copy size={16} aria-hidden="true" />
        </Button>
      </div>
    </li>)}
  </ul>;
}
