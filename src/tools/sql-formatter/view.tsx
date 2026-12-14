import { Paper, Select, Textarea } from '@mantine/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { outputRows } from '../../shared/autosize.ts';
import { createWorkerRunner, WorkerSupersededError, WorkerTimeoutError } from '../../shared/run-in-worker.ts';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { dialectNames, maxInputLength, type SqlOptions } from './format.ts';
import type { SqlJob, SqlReply } from './worker.ts';
import SqlWorker from './worker.ts?worker';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

const sampleSql = 'select u.id, u.name, count(o.id) as orders from users u left join orders o on o.user_id = u.id where u.active = true group by u.id, u.name order by orders desc limit 10;';

const timeoutMs = 5000;
const delayMs = 200;
type Outcome = SqlReply | { output?: undefined; error: { code: 'timeout' | 'failed'; line?: undefined; column?: undefined; detail?: undefined } };

export default function SqlFormatter() {
  const t = useT();
  const [options, setOption] = useToolOptions({
    dialect: dialectNames, indent: ['2', '4', 'tab'], keywords: ['upper', 'lower', 'preserve'], auto: ['0', '1'],
  }, { dialect: 'sql', indent: '2', keywords: 'upper', auto: '1' });
  const sample = useToolInput(sampleSql);
  const input = sample.value;
  const [outcome, setOutcome] = useState<Outcome>();
  const [running, setRunning] = useState(false);
  const [auto, setAuto] = useState(options.auto === '1');
  const clipboard = useClipboard();
  const runner = useMemo(() => createWorkerRunner<SqlJob, SqlReply>(() => new SqlWorker(), timeoutMs), []);
  const sqlOptions = { dialect: options.dialect, indent: options.indent, keywordCase: options.keywords } as SqlOptions;
  const optionsKey = JSON.stringify(sqlOptions);
  const history = useToolHistory('sql-formatter', {
    restore(entry) {
      restoreOptions(entry, setOption, ['dialect', 'indent', 'keywords', 'auto'] as const);
      if (entry.options?.auto) setAuto(entry.options.auto === '1');
      sample.set(entry.input ?? '');
      setOutcome(undefined);
      clipboard.reset();
    },
  });
  const draft = (output: string) => ({
    action: 'format', input, output,
    options: { dialect: options.dialect, indent: options.indent, keywords: options.keywords, auto: auto ? '1' : '0' },
  });
  const historyRef = useRef({ history, draft });
  historyRef.current = { history, draft };

  useEffect(() => () => runner.dispose(), [runner]);

  const run = useCallback((record: boolean) => {
    clipboard.reset();
    if (!input.trim()) { runner.cancel(); setOutcome(undefined); setRunning(false); return; }
    setRunning(true);
    runner.run({ input, options: JSON.parse(optionsKey) as SqlOptions }).then((reply) => {
      setOutcome(reply);
      setRunning(false);
      if (record && reply.output !== undefined) historyRef.current.history.commit(historyRef.current.draft(reply.output));
    }, (error: unknown) => {
      if (error instanceof WorkerSupersededError) return;
      setOutcome({ error: { code: error instanceof WorkerTimeoutError ? 'timeout' : 'failed' } });
      setRunning(false);
    });
  }, [input, optionsKey, runner]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!auto) { setOutcome(undefined); return; }
    const timer = setTimeout(() => run(false), delayMs);
    return () => clearTimeout(timer);
  }, [auto, run]);

  const error = outcome?.error;
  const output = outcome?.output ?? '';
  const field = useFieldError(error?.code === 'syntax');
  useIdleHistory(history, () => auto && output && !sample.isExample ? draft(output) : undefined, [output]);
  const where = error?.line ? t('sql.at', { line: error.line, column: error.column ?? 1 }) : '';

  return <Paper component="form" className="panel" autoComplete="off"
    onSubmit={(event) => { event.preventDefault(); if (!auto) run(true); }}>
    <ToolNote>{t('sql.note')}</ToolNote>
    <div className="tool-options">
      <Select label={t('sql.dialect')} value={options.dialect}
        data={dialectNames.map((value) => ({ value, label: t(('sql.dialect.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) setOption('dialect', value); }} />
      <Select label={t('sql.indent')} value={options.indent}
        data={[{ value: '2', label: t('sql.indent.2') }, { value: '4', label: t('sql.indent.4') }, { value: 'tab', label: t('sql.indent.tab') }]}
        onChange={(value) => { if (value) setOption('indent', value); }} />
      <Select label={t('sql.keywords')} value={options.keywords}
        data={(['upper', 'lower', 'preserve'] as const).map((value) => ({ value, label: t(('sql.keywords.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) setOption('keywords', value); }} />
    </div>
    <div className="tool-toolbar">
      <AutoConvertToggle checked={auto} onChange={(next) => { setOption('auto', next ? '1' : '0'); setAuto(next); clipboard.reset(); }} />
    </div>
    <Textarea label={t('common.input')} value={input} {...sample.fieldProps(() => { if (!auto) setOutcome(undefined); })} maxLength={maxInputLength} spellCheck={false} autoCapitalize="off"
      autoCorrect="off" className="compact-editor" classNames={{ input: 'code-input' }} placeholder={t('sql.placeholder')}
      {...field.inputProps} onChange={(event) => { sample.set(event.currentTarget.value); if (!auto) setOutcome(undefined); }} />
    {error && error.code !== 'empty' && <ToolError id={field.errorId} live={auto}
      message={t(('sql.error.' + error.code) as MessageKey, { max: '1 MB' }) + (where ? ' ' + where : '')}
      hint={error.code === 'syntax' ? <>{t('sql.error.syntaxHint')}{error.detail && <> <code>{error.detail}</code></>}</> : undefined} />}
    <Textarea label={t('common.output')} readOnly value={output} spellCheck={false} {...outputRows(output, 6, 24)}
      classNames={{ input: 'mono-input' }} />
    <ToolActions auto={auto} primary={{ label: t('sql.action'), busy: running && !auto }} copyValue={output} clipboard={clipboard}
      onCopy={() => { if (!sample.isExample) history.commit(draft(output)); }}
      onClear={() => { sample.clear(); setOutcome(undefined); clipboard.reset(); }} clearDisabled={!input && !outcome}>
      <ExampleButton onClick={() => { sample.loadExample(); setOutcome(undefined); clipboard.reset(); }} />
    </ToolActions>
  </Paper>;
}
