import { Button, Paper, Select, Table, TextInput } from '@mantine/core';
import { useMemo, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import {
  CronInputError, describeCron, fieldRanges, isTimeZone, maxInputLength, nextRuns, observesDst, parseCron, searchYears,
  type CronInfo,
} from './cron.ts';

const examples = ['*/5 * * * *', '0 * * * *', '0 9 * * 1-5', '30 2 * * *', '0 0 1 * *', '0 0 L * *', '0 0 * * 5#1', '0 30 9 * * MON-FRI', '@weekly'];

function zoneList() {
  try { return Intl.supportedValuesOf('timeZone'); } catch { return []; }
}

type Parsed = { info: CronInfo; error?: undefined } | { info?: undefined; error: CronInputError };

function parse(input: string): Parsed | undefined {
  if (!input.trim()) return undefined;
  try {
    return { info: parseCron(input) };
  } catch (error) {
    if (error instanceof CronInputError) return { error };
    throw error;
  }
}

export default function CronExpressionParser() {
  const t = useT();
  const { locale } = useLocale();
  const [options, setOption] = useToolOptions({
    zone: (value: string) => value === 'local' || isTimeZone(value), count: ['5', '10'], days: ['or', 'and'],
  }, { zone: 'local', count: '5', days: 'or' });
  const [input, setInputValue] = useState('*/15 9-17 * * 1-5');
  /** The starting expression is an example and is not kept until the user changes it. */
  const [edited, setEdited] = useState(false);
  const setInput = (value: string) => { setInputValue(value); setEdited(true); };
  const [now] = useState(() => new Date());
  const zones = useMemo(zoneList, []);
  const localZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const timezone = options.zone === 'local' ? undefined : options.zone;
  const parsed = useMemo(() => parse(input), [input]);
  const info = parsed?.info;
  const field = useFieldError(Boolean(parsed?.error));

  const runs = useMemo(() => info ? nextRuns(info.expanded, Number(options.count), now, timezone, options.days === 'and') : [],
    [info, options.count, options.days, timezone, now]);
  const description = info ? describeCron(info.expanded, locale === 'vi' ? 'vi' : 'en') : undefined;
  const dst = info && observesDst(timezone, now.getFullYear()) && !/^\*/.test(info.fields.find(({ name }) => name === 'hour')!.value);


  const dateFormat = useMemo(() => new Intl.DateTimeFormat(locale, {
    weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
    second: info?.hasSeconds ? '2-digit' : undefined, hourCycle: 'h23', timeZone: timezone, timeZoneName: 'short',
  }), [locale, timezone, info?.hasSeconds]);
  const relative = useMemo(() => new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }), [locale]);

  function inTime(date: Date) {
    const seconds = (date.getTime() - now.getTime()) / 1000;
    const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31_536_000], ['month', 2_592_000], ['day', 86_400], ['hour', 3600], ['minute', 60]];
    for (const [unit, size] of units) if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
    return relative.format(Math.round(seconds), 'second');
  }

  const history = useToolHistory('cron-expression-parser', {
    restore(entry) {
      restoreOptions(entry, setOption, ['zone', 'count', 'days'] as const);
      setInput(entry.input ?? '');
    },
  });
  /** The description and the next run times in UTC, so the entry reads the same in any time zone. */
  const historyOutput = info ? [description ?? '', ...runs.map((run) => run.toISOString())].filter(Boolean).join('\n') : '';
  useIdleHistory(history, () => edited && historyOutput ? {
    action: 'parse', input: input.trim(), output: historyOutput,
    options: { zone: options.zone, count: options.count, days: options.days },
  } : undefined, [historyOutput]);

  const zoneData = useMemo(() => [
    { value: 'local', label: t('cron.zone.local', { zone: localZone }) },
    { value: 'UTC', label: 'UTC' },
    ...zones.filter((zone) => zone !== 'UTC').map((zone) => ({ value: zone, label: zone })),
  ], [zones, localZone, t]);

  const error = parsed?.error;
  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
    <ToolNote>{t('cron.note')}</ToolNote>
    <TextInput label={t('cron.expression')} description={t('cron.expressionHint')} value={input} maxLength={maxInputLength}
      spellCheck={false} autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input cron-input' }}
      {...field.inputProps} onChange={(event) => setInput(event.currentTarget.value)} />
    <div className="cron-examples" role="group" aria-label={t('cron.examples')}>
      <span className="hint">{t('cron.examples')}</span>
      {examples.map((example) => <Button key={example} type="button" size="compact-sm" variant="default" className="mono-input"
        onClick={() => setInput(example)}>{example}</Button>)}
    </div>
    {error && <ToolError id={field.errorId} live message={t(('cron.error.' + error.code) as MessageKey, { count: error.detail ?? '' })}
      hint={error.code === 'invalid' && error.detail ? <code>{error.detail}</code> : undefined} />}
    {info && <>
      <p className="cron-description" role="status">{description ?? t('cron.noDescription')}</p>
      <div className="table-scroll">
        <Table className="cron-fields" withTableBorder>
          <caption className="section-label">{t('cron.fields')}</caption>
          <Table.Thead><Table.Tr>
            <Table.Th scope="col">{t('cron.field')}</Table.Th>
            <Table.Th scope="col">{t('cron.value')}</Table.Th>
            <Table.Th scope="col">{t('cron.allowed')}</Table.Th>
          </Table.Tr></Table.Thead>
          <Table.Tbody>{info.fields.map(({ name, value }) => <Table.Tr key={name}>
            <Table.Th scope="row">{t(('cron.field.' + name) as MessageKey)}</Table.Th>
            <Table.Td><code>{value}</code></Table.Td>
            <Table.Td>{fieldRanges[name]}</Table.Td>
          </Table.Tr>)}</Table.Tbody>
        </Table>
      </div>
      {info.expanded !== input.trim() && <p className="hint">{t('cron.expanded', { expression: info.expanded })}</p>}
    </>}
    <div className="tool-options">
      <Select label={t('cron.zone')} value={options.zone} data={zoneData} searchable maxDropdownHeight={280}
        nothingFoundMessage={t('cron.zone.none')} onChange={(value) => { if (value) setOption('zone', value); }} />
      <Select label={t('cron.count')} value={options.count} data={['5', '10']}
        onChange={(value) => { if (value) setOption('count', value); }} />
      {info?.dayConflict && <Select label={t('cron.days')} value={options.days}
        data={[{ value: 'or', label: t('cron.days.or') }, { value: 'and', label: t('cron.days.and') }]}
        onChange={(value) => { if (value) setOption('days', value); }} />}
    </div>
    {info?.dayConflict && <p className="hint">{t('cron.daysHint')}</p>}
    {info && <section aria-labelledby="cron-runs-title">
      <h2 id="cron-runs-title" className="section-label">{t('cron.nextRuns')}</h2>
      {runs.length
        ? <ol className="cron-runs">{runs.map((run) => <li key={run.getTime()}>
          <time dateTime={run.toISOString()}>{dateFormat.format(run)}</time> <span className="hint-inline">{inTime(run)}</span>
        </li>)}</ol>
        : <ToolWarning>{t('cron.noRuns', { years: searchYears })}</ToolWarning>}
      {dst && runs.length > 0 && <p className="hint">{t('cron.dst')}</p>}
    </section>}
  </Paper>;
}
