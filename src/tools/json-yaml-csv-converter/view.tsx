import { Button, Checkbox, Paper, Select, Textarea } from '@mantine/core';
import { ArrowLeftRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { currentRoute, replaceRoute } from '../../app/router.ts';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { outputRows } from '../../shared/autosize.ts';
import { createWorkerRunner, WorkerSupersededError, WorkerTimeoutError } from '../../shared/run-in-worker.ts';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { delimiters, formats, maxInputLength, type ConvertOptions, type ConvertWarning, type DataFormat, type DelimiterName } from './convert.ts';
import { directionPages } from './tool.ts';
import type { ConvertJob, ConvertReply } from './worker.ts';
import ConvertWorker from './worker.ts?worker';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

/** The same three rows in each source format, so every direction page starts with a result. */
const sampleData: Record<DataFormat, string> = {
  json: "[\n  {\n    \"id\": 1,\n    \"name\": \"Alice\",\n    \"city\": \"Hà Nội\"\n  },\n  {\n    \"id\": 2,\n    \"name\": \"Bob\",\n    \"city\": \"Đà Nẵng\"\n  },\n  {\n    \"id\": 3,\n    \"name\": \"Chi\",\n    \"city\": \"Huế\"\n  }\n]",
  yaml: "- id: 1\n  name: Alice\n  city: Hà Nội\n- id: 2\n  name: Bob\n  city: Đà Nẵng\n- id: 3\n  name: Chi\n  city: Huế\n",
  csv: "id,name,city\n1,Alice,Hà Nội\n2,Bob,Đà Nẵng\n3,Chi,Huế\n",
};

const timeoutMs = 5000;
const delayMs = 200;
const delimiterNames = Object.keys(delimiters) as DelimiterName[];
const placeholders: Record<DataFormat, string> = {
  json: '[{"name": "Ada", "role": {"title": "Engineer"}}]',
  yaml: '- name: Ada\n  role:\n    title: Engineer',
  csv: 'name,role.title\nAda,Engineer',
};

type Outcome = ConvertReply | { result?: undefined; error: { code: 'timeout' | 'failed'; line?: undefined; column?: undefined; detail?: undefined } };

export default function JsonYamlCsvConverter() {
  const t = useT();
  const [options, setOption] = useToolOptions({
    from: formats, to: formats, indent: ['2', '4'], delimiter: ['auto', ...delimiterNames], out: delimiterNames,
    header: ['0', '1'], types: ['0', '1'], auto: ['0', '1'],
  }, { from: 'json', to: 'yaml', indent: '2', delimiter: 'auto', out: 'comma', header: '1', types: '1', auto: '1' });
  const [outcome, setOutcome] = useState<Outcome>();
  const [running, setRunning] = useState(false);
  const [auto, setAuto] = useState(options.auto === '1');
  const clipboard = useClipboard();
  const runner = useMemo(() => createWorkerRunner<ConvertJob, ConvertReply>(() => new ConvertWorker(), timeoutMs), []);
  const from = options.from as DataFormat;
  const to = options.to as DataFormat;
  const sample = useToolInput(sampleData[from]);
  const input = sample.value;

  useEffect(() => () => runner.dispose(), [runner]);

  const convertOptions: ConvertOptions = {
    from, to, indent: options.indent === '4' ? 4 : 2,
    csvDelimiter: options.delimiter as DelimiterName | 'auto', outDelimiter: options.out as DelimiterName,
    header: options.header === '1', types: options.types === '1',
  };
  const optionsKey = JSON.stringify(convertOptions);
  const history = useToolHistory('json-yaml-csv-converter', {
    restore(entry) {
      const saved = entry.options ?? {};
      if ((formats as readonly string[]).includes(saved.from) && (formats as readonly string[]).includes(saved.to) && saved.from !== saved.to)
        setDirection(saved.from as DataFormat, saved.to as DataFormat);
      restoreOptions(entry, setOption, ['indent', 'delimiter', 'out', 'header', 'types', 'auto'] as const);
      if (saved.auto) setAuto(saved.auto === '1');
      sample.set(entry.input ?? '');
      setOutcome(undefined);
      clipboard.reset();
    },
  });
  const draft = (output: string) => ({
    action: 'convert', input, output,
    options: {
      from, to, indent: options.indent, delimiter: options.delimiter, out: options.out,
      header: options.header, types: options.types, auto: auto ? '1' : '0',
    },
  });
  const historyRef = useRef({ history, draft });
  historyRef.current = { history, draft };

  const run = useCallback((record: boolean) => {
    clipboard.reset();
    if (!input.trim()) { runner.cancel(); setOutcome(undefined); setRunning(false); return; }
    setRunning(true);
    runner.run({ input, options: JSON.parse(optionsKey) as ConvertOptions }).then((reply) => {
      setOutcome(reply);
      setRunning(false);
      if (record && reply.result) historyRef.current.history.commit(historyRef.current.draft(reply.result.output));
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

  /**
   * Direction lives in the page (/json-to-yaml/ and so on). Changing it moves to that page without reloading;
   * the input stays and the page's options take over.
   */
  function setDirection(nextFrom: DataFormat, nextTo: DataFormat) {
    if (nextFrom === nextTo) [nextFrom, nextTo] = [to, from];
    const page = directionPages.find(({ options: preset }) => preset.from === nextFrom && preset.to === nextTo)!;
    const params = new URLSearchParams(currentRoute().query);
    params.delete('from');
    params.delete('to');
    replaceRoute({ page: page.id, query: params.toString() });
  }

  const result = outcome?.result;
  const error = outcome?.error;
  const output = result?.output ?? '';
  useIdleHistory(history, () => auto && output && !sample.isExample ? draft(output) : undefined, [output]);
  const inputField = useFieldError(Boolean(error && error.code !== 'timeout' && error.code !== 'failed'));
  const formatLabel = (format: DataFormat) => t(('convert.format.' + format) as MessageKey);

  function warningText(warning: ConvertWarning) {
    const key = ('convert.warning.' + warning.code) as MessageKey;
    return t(key, { ...warning, count: 'count' in warning ? warning.count : 0, sample: 'sample' in warning ? warning.sample : '' });
  }

  function errorMessage() {
    if (!error) return '';
    const where = error.line ? error.column ? t('convert.at', { line: error.line, column: error.column }) : t('convert.atLine', { line: error.line }) : '';
    return t(('convert.error.' + error.code) as MessageKey, { format: formatLabel(from), max: '5 MB' }) + (where ? ' ' + where : '');
  }

  return <Paper component="form" className="panel" autoComplete="off"
    onSubmit={(event) => { event.preventDefault(); if (!auto) run(true); }}>
    <ToolNote>{t('convert.note')}</ToolNote>
    <div className="tool-options convert-direction">
      <Select label={t('convert.from')} value={from} data={formats.map((value) => ({ value, label: formatLabel(value) }))}
        onChange={(value) => { if (value) setDirection(value as DataFormat, to); }} />
      <Button type="button" variant="default" className="convert-swap" aria-label={t('convert.swap')} title={t('convert.swap')}
        onClick={() => { setDirection(to, from); if (output) sample.set(output); }}>
        <ArrowLeftRight size={18} aria-hidden="true" />
      </Button>
      <Select label={t('convert.to')} value={to} data={formats.map((value) => ({ value, label: formatLabel(value) }))}
        onChange={(value) => { if (value) setDirection(from, value as DataFormat); }} />
    </div>
    <div className="tool-options">
      {to !== 'csv' && <Select label={t('convert.indent')} value={options.indent}
        data={[{ value: '2', label: t('convert.indent.2') }, { value: '4', label: t('convert.indent.4') }]}
        onChange={(value) => { if (value) setOption('indent', value); }} />}
      {from === 'csv' && <Select label={t('convert.delimiter')} value={options.delimiter}
        data={['auto', ...delimiterNames].map((value) => ({ value, label: t(('convert.delimiter.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) setOption('delimiter', value); }} />}
      {to === 'csv' && <Select label={t('convert.outDelimiter')} value={options.out}
        data={delimiterNames.map((value) => ({ value, label: t(('convert.delimiter.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) setOption('out', value); }} />}
    </div>
    {(from === 'csv' || to === 'csv') && <div className="checkbox-group">
      <Checkbox label={t('convert.header')} checked={options.header === '1'}
        onChange={(event) => setOption('header', event.currentTarget.checked ? '1' : '0')} />
      {from === 'csv' && <Checkbox label={t('convert.types')} checked={options.types === '1'}
        onChange={(event) => setOption('types', event.currentTarget.checked ? '1' : '0')} />}
    </div>}
    <div className="tool-toolbar">
      <AutoConvertToggle checked={auto} onChange={(next) => { setOption('auto', next ? '1' : '0'); setAuto(next); clipboard.reset(); }} />
    </div>
    <div className="editors">
      <Textarea label={t('convert.input', { format: formatLabel(from) })} value={input} {...sample.fieldProps(() => { if (!auto) setOutcome(undefined); })} maxLength={maxInputLength} spellCheck={false}
        autoCapitalize="off" autoCorrect="off" className="compact-editor" classNames={{ input: 'code-input' }}
        placeholder={placeholders[from]} {...inputField.inputProps}
        onChange={(event) => { sample.set(event.currentTarget.value); if (!auto) setOutcome(undefined); }} />
      <Textarea label={t('convert.output', { format: formatLabel(to) })} readOnly value={output} spellCheck={false} {...outputRows(output, 6, 20)} classNames={{ input: 'mono-input' }} />
    </div>
    {error && <ToolError id={inputField.errorId} live={auto} message={errorMessage()}
      hint={error.detail ? <code>{error.detail}</code> : undefined} />}
    {result?.delimiter && options.delimiter === 'auto' && <p className="hint" role="status">
      {t('convert.detected', { delimiter: t(('convert.delimiter.' + result.delimiter) as MessageKey) })}</p>}
    {result?.warnings.map((warning) => <ToolWarning key={warning.code}>{warningText(warning)}</ToolWarning>)}
    <ToolActions auto={auto} primary={{ label: t('convert.action'), busy: running && !auto }}
      copyValue={output} clipboard={clipboard} onCopy={() => { if (!sample.isExample) history.commit(draft(output)); }}
      onClear={() => { sample.clear(); setOutcome(undefined); clipboard.reset(); }} clearDisabled={!input && !outcome}>
      <ExampleButton onClick={() => { sample.loadExample(); setOutcome(undefined); clipboard.reset(); }} />
    </ToolActions>
  </Paper>;
}
