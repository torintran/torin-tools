import { Button, Checkbox } from '@mantine/core';
import { Copy, Eraser, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from '../i18n/context.tsx';
import type { useClipboard } from './use-clipboard.ts';

type Clipboard = ReturnType<typeof useClipboard>;

export type PrimaryAction = {
  label: string;
  /** Defaults to a submit button so Enter in the tool form runs it. */
  type?: 'submit' | 'button';
  onClick?: () => void;
  disabled?: boolean;
  busy?: boolean;
};

/**
 * Shared action bar: [Primary] [Copy output] [extra…] status … [Clear].
 * When `auto` is on, the primary button is replaced by an "Auto-converting" label
 * so users never see a greyed-out primary button without an explanation.
 */
export function ToolActions({ primary, auto, autoLabel, copyValue, copyLabel, clipboard, onCopy, onClear, clearDisabled, children }: {
  primary?: PrimaryAction;
  auto?: boolean;
  autoLabel?: string;
  copyValue?: string;
  copyLabel?: string;
  clipboard?: Clipboard;
  /** Runs after Copy, for example to save the copied result to history. */
  onCopy?: () => void;
  onClear?: () => void;
  clearDisabled?: boolean;
  children?: ReactNode;
}) {
  const t = useT();
  return <div className="actions tool-actions">
    {auto
      ? <span className="auto-status"><Zap size={16} aria-hidden="true" />{autoLabel ?? t('common.autoConverting')}</span>
      : primary && <Button type={primary.type ?? 'submit'} variant="filled" onClick={primary.onClick}
        disabled={primary.disabled || primary.busy}>
        {primary.busy ? t('common.working') : primary.label}
      </Button>}
    {copyValue !== undefined && clipboard && <Button type="button" disabled={!copyValue}
      leftSection={<Copy size={16} aria-hidden="true" />}
      onClick={() => { void clipboard.copy(copyValue); onCopy?.(); }}>
      {copyLabel ?? t('common.copyOutput')}
    </Button>}
    {children}
    {clipboard && <span role="status" className="clipboard-status">{clipboard.status}</span>}
    {onClear && <Button type="button" variant="subtle" className="clear-action" disabled={clearDisabled}
      leftSection={<Eraser size={16} aria-hidden="true" />} onClick={onClear}>
      {t('common.clear')}
    </Button>}
  </div>;
}

/** The one switch for run-as-you-type behaviour, with one name in every tool. */
export function AutoConvertToggle({ checked, onChange, disabled }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const t = useT();
  return <Checkbox className="auto-toggle" label={t('common.autoConvert')} checked={checked} disabled={disabled}
    onChange={(event) => onChange(event.currentTarget.checked)} />;
}
