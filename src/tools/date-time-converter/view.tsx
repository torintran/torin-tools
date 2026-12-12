import { Button, Paper, Select, TextInput } from '@mantine/core';
import { Copy } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import {
  convertDateTime,
  DateTimeError,
  inputFormats,
  suggestDateFormat,
  type DateInputFormat,
  type DateOutputId,
  type DateTimeParts,
} from './convert.ts';

const outputLabel: Record<DateOutputId, MessageKey> = {
  'js-locale': 'dateTime.out.jsLocale',
  iso8601: 'dateTime.out.iso8601',
  iso9075: 'dateTime.out.iso9075',
  rfc3339: 'dateTime.out.rfc3339',
  rfc7231: 'dateTime.out.rfc7231',
  'unix-s': 'dateTime.out.unixS',
  'unix-ms': 'dateTime.out.unixMs',
  utc: 'dateTime.out.utc',
  mongo: 'dateTime.out.mongo',
  excel: 'dateTime.out.excel',
};

const formatLabel = (format: DateInputFormat) => ('dateTime.format.' + format) as MessageKey;

export default function DateTimeConverter() {
  const t = useT();
  const clipboard = useClipboard();
  const [input, setInputValue] = useState(() => new Date().toISOString());
  /** The time shown on arrival is not kept until the user changes it. */
  const [edited, setEdited] = useState(false);
  const setInput = (value: string) => { setInputValue(value); setEdited(true); };
  const [options, setOption] = useToolOptions({ format: inputFormats }, { format: 'auto' });
  const format = options.format as DateInputFormat;
  const deferredInput = useDeferredValue(input);

  const conversion = useMemo(() => {
    if (!deferredInput.trim()) return { parts: undefined as DateTimeParts | undefined, error: '', suggestion: undefined };
    try {
      return { parts: convertDateTime(deferredInput, format), error: '', suggestion: undefined };
    } catch (failure) {
      return {
        parts: undefined,
        error: failure instanceof DateTimeError
          ? t(('dateTime.error.' + failure.code) as MessageKey)
          : t('dateTime.failed'),
        suggestion: suggestDateFormat(deferredInput, format),
      };
    }
  }, [deferredInput, format, t]);
  const field = useFieldError(Boolean(conversion.error));

  const history = useToolHistory('date-time-converter', {
    restore(entry) {
      restoreOptions(entry, setOption, ['format'] as const);
      setInput(entry.input ?? '');
      clipboard.reset();
    },
  });
  const historyOutput = conversion.parts?.outputs.map(({ id, value }) => t(outputLabel[id]) + ': ' + value).join('\n') ?? '';
  const draft = () => ({ action: 'convert', input: deferredInput, output: historyOutput, options: { format } });
  useIdleHistory(history, () => edited && historyOutput ? draft() : undefined, [historyOutput]);

  function useNow() {
    setInput(new Date().toISOString());
    clipboard.reset();
  }

  return <Paper component="section" className="panel" aria-label={t('dateTime.name')}>
    <ToolNote>{t('dateTime.note')}</ToolNote>
    <div className="date-time-input-row">
      <TextInput className="date-time-input" label={t('dateTime.input')} value={input} maxLength={200}
        spellCheck={false} autoCapitalize="off" autoCorrect="off" {...field.inputProps}
        description={format === 'auto' && conversion.parts
          ? t('dateTime.detected', { format: t(formatLabel(conversion.parts.detected)) })
          : undefined}
        placeholder={t('dateTime.placeholder')}
        onChange={(event) => { setInput(event.currentTarget.value); clipboard.reset(); }} />
      <Select className="date-time-format" label={t('dateTime.inputFormat')} value={format}
        data={inputFormats.map((value) => ({ value, label: t(formatLabel(value)) }))}
        onChange={(value) => {
          if (value && inputFormats.includes(value as DateInputFormat)) {
            setOption('format', value);
            clipboard.reset();
          }
        }} />
    </div>
    {conversion.error && <ToolError id={field.errorId} live message={conversion.error}
      hint={conversion.suggestion
        ? t('dateTime.suggest', { format: t(formatLabel(conversion.suggestion)) })
        : format === 'auto' ? t('dateTime.autoHint') : undefined}
      fix={conversion.suggestion
        ? { label: t('dateTime.switchAuto'), onClick: () => { setOption('format', 'auto'); clipboard.reset(); } }
        : undefined} />}
    <ToolActions auto primary={undefined} clipboard={clipboard}
      onClear={() => { setInput(''); clipboard.reset(); }} clearDisabled={!input}>
      <Button type="button" onClick={useNow}>{t('dateTime.now')}</Button>
    </ToolActions>
    {conversion.parts && <ul className="date-time-results" aria-label={t('dateTime.results')}>
      {conversion.parts.outputs.map(({ id, value }) => <li key={id}>
        <span className="date-time-label">{t(outputLabel[id])}</span>
        <div className="date-time-value">
          <TextInput readOnly value={value} aria-label={t(outputLabel[id])} spellCheck={false} />
          <Button type="button" variant="subtle" className="chrome-icon copy-icon"
            aria-label={t('common.copyValue', { label: t(outputLabel[id]) })}
            onClick={() => { void clipboard.copy(value); if (edited) history.commit(draft()); }}>
            <Copy size={16} aria-hidden="true" />
          </Button>
        </div>
      </li>)}
    </ul>}
  </Paper>;
}
