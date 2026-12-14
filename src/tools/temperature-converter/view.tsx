import { Button, Paper, Select, TextInput } from '@mantine/core';
import { Copy } from 'lucide-react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { convertTemperature, units, type TemperatureUnit } from './convert.ts';

const labels = { C: '°C', F: '°F', K: 'K' };

export default function TemperatureConverter() {
  const t = useT();
  const clipboard = useClipboard();
  const sample = useToolInput('100');
  const input = sample.value;
  const setInput = sample.set;
  /** A loaded example is not kept until the user changes it. */
  const edited = !sample.isExample;
  const [options, setOption] = useToolOptions({ unit: units }, { unit: 'C' });
  const unit = options.unit as TemperatureUnit;
  const result = convertTemperature(input, unit);
  const invalid = !result && Boolean(input.trim());
  const field = useFieldError(invalid);
  const format = (value: TemperatureUnit) => result ? String(Number(result[value].toPrecision(12))) : '';
  const history = useToolHistory('temperature-converter', {
    restore(entry) {
      restoreOptions(entry, setOption, ['unit'] as const);
      setInput(entry.input ?? '');
      clipboard.reset();
    },
  });
  const historyOutput = result ? units.map((value) => format(value) + ' ' + labels[value]).join('\n') : '';
  const draft = () => ({ action: 'convert', input: input.trim(), output: historyOutput, options: { unit } });
  useIdleHistory(history, () => edited && historyOutput ? draft() : undefined, [historyOutput]);

  return <Paper className="panel">
    <div className="tool-options">
      <TextInput label={t('temperature.input')} value={input} maxLength={48} inputMode="decimal"
        {...field.inputProps}
        onChange={(event) => { setInput(event.currentTarget.value); clipboard.reset(); }} />
      <Select label={t('temperature.unit')} value={unit}
        data={units.map((value) => ({ value, label: labels[value] }))}
        onChange={(value) => { if (value === 'C' || value === 'F' || value === 'K') { setOption('unit', value); clipboard.reset(); } }} />
    </div>
    {invalid && <ToolError id={field.errorId} live message={t('temperature.invalid')} hint={t('temperature.hint')} />}
    <ul className="date-time-results" aria-label={t('temperature.results')}>
      {units.map((value) => {
        const text = format(value);
        return <li key={value}>
          <span className="date-time-label">{labels[value]}</span>
          <div className="date-time-value">
            <TextInput readOnly value={text} aria-label={labels[value]} />
            <Button type="button" variant="subtle" className="chrome-icon copy-icon" disabled={!text}
              aria-label={t('common.copyValue', { label: labels[value] })}
              onClick={() => { void clipboard.copy(text); if (edited) history.commit(draft()); }}>
              <Copy size={16} aria-hidden="true" />
            </Button>
          </div>
        </li>;
      })}
    </ul>
    <ToolActions auto clipboard={clipboard}
      onClear={() => { setInput(''); clipboard.reset(); }} clearDisabled={!input}>
      <ExampleButton onClick={() => { sample.loadExample(); clipboard.reset(); }} />
    </ToolActions>
  </Paper>;
}
