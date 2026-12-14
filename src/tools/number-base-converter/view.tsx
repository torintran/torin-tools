import { Checkbox, Paper, Select, TextInput } from '@mantine/core';
import { useMemo, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { ValueRows } from '../../shared/value-rows.tsx';
import { BaseInputError, bitLength, formatBits, formatNumber, maxDigits, parseNumber, twosComplement, widths, type Width } from './base.ts';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

const inputBases = ['auto', '2', '8', '10', '16', '36'] as const;
const customBase = (value: string) => /^\d{1,2}$/.test(value) && Number(value) >= 2 && Number(value) <= 36;

export default function NumberBaseConverter() {
  const t = useT();
  const [options, setOption] = useToolOptions({
    from: inputBases, custom: customBase, width: widths.map(String), group: ['0', '1'],
  }, { from: 'auto', custom: '36', width: '32', group: '1' });
  const sample = useToolInput('255');
  const input = sample.value;
  const [custom, setCustom] = useState(options.custom);
  const clipboard = useClipboard();
  const group = options.group === '1';
  const width = Number(options.width) as Width;

  const parsed = useMemo(() => {
    if (!input.trim()) return undefined;
    try {
      return { ...parseNumber(input, options.from === 'auto' ? 'auto' : Number(options.from)) };
    } catch (error) {
      if (error instanceof BaseInputError) return { error };
      throw error;
    }
  }, [input, options.from]);
  const value = parsed && 'value' in parsed ? parsed.value : undefined;
  const error = parsed && 'error' in parsed ? parsed.error : undefined;
  const field = useFieldError(Boolean(error));
  const customValid = customBase(custom);

  const bits = value !== undefined ? twosComplement(value, width) : undefined;
  const rows = [
    { id: 'bin', label: t('base.binary'), value: value === undefined ? '' : formatNumber(value, 2, group ? 4 : 0) },
    { id: 'oct', label: t('base.octal'), value: value === undefined ? '' : formatNumber(value, 8, group ? 3 : 0) },
    { id: 'dec', label: t('base.decimal'), value: value === undefined ? '' : formatNumber(value, 10, group ? 3 : 0) },
    { id: 'hex', label: t('base.hex'), value: value === undefined ? '' : formatNumber(value, 16, group ? 2 : 0) },
    { id: 'custom', label: t('base.custom', { base: customValid ? custom : '?' }), value: value === undefined || !customValid ? '' : formatNumber(value, Number(custom)) },
  ];
  const twos = value !== undefined && value < 0n && bits !== undefined ? [
    { id: 'twos-bin', label: t('base.twosBinary', { width }), value: formatBits(bits, 2, width, group) },
    { id: 'twos-hex', label: t('base.twosHex', { width }), value: formatBits(bits, 16, width, group) },
  ] : [];

  const history = useToolHistory('number-base-converter', {
    restore(entry) {
      restoreOptions(entry, setOption, ['from', 'custom', 'width', 'group'] as const);
      if (entry.options?.custom && customBase(entry.options.custom)) setCustom(entry.options.custom);
      sample.set(entry.input ?? '');
      clipboard.reset();
    },
  });
  const allRows = [...rows, ...twos];
  const output = value === undefined ? '' : allRows.filter((row) => row.value).map((row) => row.label + ': ' + row.value).join('\n');
  const draft = () => ({ action: 'convert', input, output, options: { from: options.from, custom: options.custom, width: options.width, group: options.group } });
  useIdleHistory(history, () => output && !sample.isExample ? draft() : undefined, [output]);

  function errorMessage(failure: BaseInputError) {
    return t(('base.error.' + failure.code) as MessageKey, {
      char: failure.char ?? '', position: (failure.index ?? 0) + 1, max: maxDigits.toLocaleString(),
    });
  }

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
    <ToolNote>{t('base.note')}</ToolNote>
    <div className="tool-options">
      <Select label={t('base.from')} value={options.from}
        data={inputBases.map((base) => ({ value: base, label: t(('base.from.' + base) as MessageKey) }))}
        onChange={(next) => { if (next) setOption('from', next); }} />
      <TextInput className="quantity-input" label={t('base.customBase')} type="number" min={2} max={36} value={custom}
        error={!customValid ? t('base.error.customBase') : undefined}
        onChange={(event) => { setCustom(event.currentTarget.value); setOption('custom', event.currentTarget.value); }} />
      <Select label={t('base.width')} value={options.width} data={widths.map((bitsWidth) => ({ value: String(bitsWidth), label: t('base.widthBits', { bits: bitsWidth }) }))}
        onChange={(next) => { if (next) setOption('width', next); }} />
    </div>
    <div className="checkbox-group">
      <Checkbox label={t('base.group')} checked={group} onChange={(event) => setOption('group', event.currentTarget.checked ? '1' : '0')} />
    </div>
    <TextInput label={t('base.number')} value={input} description={t('base.numberHint')} {...sample.fieldProps(() => clipboard.reset())} maxLength={maxDigits + 200}
      spellCheck={false} autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input cron-input' }}
      {...field.inputProps} onChange={(event) => { sample.set(event.currentTarget.value); clipboard.reset(); }} />
    {error && error.code !== 'empty' && <ToolError id={field.errorId} live message={errorMessage(error)} />}
    {value !== undefined && <p className="hint" role="status">{t('base.bits', { bits: bitLength(value) })}</p>}
    <ValueRows rows={allRows} label={t('base.results')} clipboard={clipboard}
      onCopy={() => { if (output && !sample.isExample) history.commit(draft()); }} />
    {value !== undefined && bits === undefined && <ToolWarning>{t('base.tooWide', { width })}</ToolWarning>}
    <ToolActions clipboard={clipboard} onClear={() => { sample.clear(); clipboard.reset(); }} clearDisabled={!input}>
    <ExampleButton onClick={() => { sample.loadExample(); clipboard.reset(); }} />
  </ToolActions>
  </Paper>;
}
