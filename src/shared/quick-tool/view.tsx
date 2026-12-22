import '@mantine/core/styles/ActionIcon.css';
import '@mantine/core/styles/PasswordInput.css';
import '@mantine/core/styles/ColorSwatch.css';
import '@mantine/core/styles/ColorPicker.css';
import '@mantine/core/styles/ColorInput.css';
import { Button, Checkbox, ColorInput, Input, Paper, PasswordInput, Select, Table, Textarea, TextInput } from '@mantine/core';
import { Copy } from 'lucide-react';
import { useContext, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { EntryId } from '../../i18n/messages/entries.ts';
import { outputRows } from '../autosize.ts';
import { ExampleButton } from '../example-button.tsx';
import { ToolActions } from '../tool-actions.tsx';
import { ToolError, useFieldError } from '../tool-feedback.tsx';
import { useClipboard } from '../use-clipboard.ts';
import { ValueRows } from '../value-rows.tsx';
import { entryNameKey } from './define.ts';
import { CssPreview, FileButton, HtmlPreview, SvgPreview } from './previews.tsx';
import { createContext, exampleValues, initialValues, InputError, runMode, type Context, type Field, type L, type Mode, type Output, type Values } from './types.ts';

export const maxTextLength = 500_000;

type Result = { output?: Output; error?: L; pending?: Promise<Output | undefined> };

function failure(error: unknown): Result {
  if (error instanceof InputError) return { error: error.text };
  return { error: ['This input could not be processed.', 'Không xử lý được dữ liệu này.'] };
}

function compute(mode: Mode, values: Values, context: Context): Result {
  try {
    const output = runMode(mode, values, context);
    return output instanceof Promise ? { pending: output } : { output };
  } catch (error) {
    return failure(error);
  }
}

/** Result of a run; while an asynchronous run works, the last result of the same mode stays on screen. */
function useSettled(run: Result, mode: string): Result {
  const [settled, setSettled] = useState<{ run: Result; mode: string; result: Result }>();
  useEffect(() => {
    if (!run.pending) return;
    let current = true;
    const settle = (result: Result) => { if (current) setSettled({ run, mode, result }); };
    run.pending.then((output) => settle({ output }), (error: unknown) => settle(failure(error)));
    return () => { current = false; };
  }, [run, mode]);
  if (!run.pending) return run;
  return settled?.mode === mode ? settled.result : {};
}

function outputText(output: Output | undefined, context: Context) {
  if (!output) return '';
  return [
    output.text,
    output.rows?.map(([label, value]) => context.t(label) + ': ' + value).join('\n'),
    output.table && [output.table.head.map(context.t), ...output.table.rows].map((row) => row.join('\t')).join('\n'),
  ].filter(Boolean).join('\n\n');
}

/** The page of every quick tool. The page URL picks the mode; choosing another mode moves to its page. */
export function QuickTool({ toolId, modes }: { toolId: string; modes: readonly Mode[] }) {
  const t = useT();
  const { locale } = useLocale();
  const context = useMemo(() => createContext(locale), [locale]);
  const presetMode = useContext(ToolPresetContext).mode;
  const mode = modes.find(({ id }) => id === (presetMode ?? toolId)) ?? modes[0];
  // One set of values for all modes, so text typed in one stays when switching to another with the same field.
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [isExample, setIsExample] = useState(false);
  // Generators show a result on arrival; the seed only forces a new run.
  const [seed, setSeed] = useState(0);
  const [generatedByUser, setGeneratedByUser] = useState(false);
  const [restored, setRestored] = useState<{ mode: string; output: Output }>();
  const clipboard = useClipboard();

  const values = useMemo(() => {
    const own = Object.fromEntries(mode.fields.flatMap(({ id, options }) =>
      typed[id] === undefined || (options && !options.some(([value]) => value === typed[id])) ? [] : [[id, typed[id]]]));
    return { ...initialValues(mode), ...own, ...(isExample ? { ...exampleValues(mode, locale), ...own } : {}) } as Record<string, string>;
  }, [mode, typed, isExample, locale]);
  const deferred = useDeferredValue(values);
  const run = useMemo(() => compute(mode, deferred, context), [mode, deferred, context, seed]);
  useEffect(() => {
    if (!mode.tick) return;
    const timer = setInterval(() => setSeed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [mode.tick]);
  const live = useSettled(run, mode.id);
  const result: Result = restored?.mode === mode.id ? { output: restored.output } : live;
  const { output, error } = result;
  const copyText = output?.text ?? outputText(output, context);
  const fieldError = useFieldError(Boolean(error));

  const area = mode.fields.some(({ kind }) => kind === 'area');
  const settings = mode.fields.filter(({ kind }) => kind !== 'area' && kind !== 'check');
  const checks = mode.fields.filter(({ kind }) => kind === 'check');
  const areas = mode.fields.filter(({ kind }) => kind === 'area');
  const calculator = !area && !mode.generate && !mode.wide;
  const styled = Boolean(output?.preview || output?.svg);
  const showOutput = !mode.textless && (area || Boolean(mode.generate));
  const hasExample = mode.fields.some(({ example }) => example !== undefined);
  const hasInput = mode.fields.some(({ id }) => typed[id]) || isExample;

  function openMode(id: string) {
    clipboard.reset();
    replaceRoute({ page: id, query: '' });
  }

  function change(id: string, value: string) {
    // Editing the example turns the rest of it into the user's own values.
    setTyped((current) => ({ ...(isExample ? { ...exampleValues(mode, locale), ...current } : current), [id]: value }));
    setIsExample(false);
    setRestored(undefined);
    clipboard.reset();
  }

  function clear() {
    setTyped({});
    setIsExample(false);
    setRestored(undefined);
    clipboard.reset();
  }

  const history = useToolHistory(toolId, {
    restore(entry) {
      const next = modes.find(({ id }) => id === entry.action) ?? modes[0];
      const main = next.fields.find(({ kind }) => kind === 'area') ?? next.fields.find(({ kind }) => kind === 'text' || kind === 'number');
      setTyped({ ...entry.extra, ...(main && entry.input !== undefined ? { [main.id]: entry.input } : {}) });
      setIsExample(false);
      setRestored(next.generate && entry.output ? { mode: next.id, output: { text: entry.output } } : undefined);
      openMode(next.id);
    },
  });
  const draft = () => {
    const main = areas[0] ?? mode.fields.find(({ kind }) => kind === 'text' || kind === 'number');
    return {
      action: mode.id,
      input: main && values[main.id],
      output: outputText(output, context),
      extra: Object.fromEntries(mode.fields.filter((field) => field !== main && values[field.id]).map(({ id }) => [id, values[id]])),
    };
  };
  const keepable = Boolean(output) && !isExample && !restored;
  useIdleHistory(history, () => keepable && (mode.tick ? false : mode.generate && !mode.live ? generatedByUser : hasInput) ? draft() : undefined, [live, keepable]);
  const keep = () => { if (keepable) history.commit(draft()); };

  function generate() {
    setRestored(undefined);
    setGeneratedByUser(true);
    setSeed((value) => value + 1);
    clipboard.reset();
  }

  function control(field: Field) {
    const label = context.t(field.label);
    const value = values[field.id] ?? '';
    const placeholder = field.placeholder ?? (field.kind === 'number' || field.kind === 'text' ? field.example : undefined);
    const common = {
      label,
      description: field.hint && context.t(field.hint),
      placeholder: placeholder && context.t(placeholder),
    };
    if (field.kind === 'select') return <Select key={field.id} {...common} value={value} searchable={field.options!.length > 12}
      data={field.options!.map(([option, name]) => ({ value: option, label: context.t(name) }))}
      onChange={(next) => { if (next) change(field.id, next); }} />;
    if (field.kind === 'area') return <Textarea key={field.id} {...common} value={value} maxLength={maxTextLength} spellCheck={false}
      autoCapitalize="off" autoCorrect="off" rows={areas.length > 1 ? 8 : 12} classNames={{ input: 'mono-input' }}
      {...(field === areas[0] ? fieldError.inputProps : {})}
      onFocus={(event) => { if (isExample) event.currentTarget.select(); }}
      onChange={(event) => change(field.id, event.currentTarget.value)} />;
    if (field.kind === 'range') return <Input.Wrapper key={field.id} label={label + ': ' + value + (field.unit ? ' ' + context.t(field.unit) : '')} description={common.description} labelProps={{ htmlFor: toolId + '-' + field.id }}>
      <input id={toolId + '-' + field.id} className="quick-range" type="range" min={field.min} max={field.max} step={field.step ?? 1} value={value}
        onChange={(event) => change(field.id, event.currentTarget.value)} />
    </Input.Wrapper>;
    if (field.kind === 'color') return <ColorInput key={field.id} size="md" {...common} value={value} format="hex" eyeDropperButtonProps={{ 'aria-label': t('quick.pickColor') }}
      onChange={(next) => change(field.id, next)} />;
    if (field.kind === 'password') return <PasswordInput key={field.id} size="md" {...common} value={value} maxLength={2_000} autoComplete="off"
      onChange={(event) => change(field.id, event.currentTarget.value)} />;
    return <TextInput key={field.id} {...common} value={value} type={field.kind} maxLength={2_000}
      {...(field.kind === 'number' ? { step: 'any', min: field.min, max: field.max, inputMode: 'decimal' as const } : {})}
      autoComplete="off" spellCheck={false} rightSection={field.unit && <span className="field-unit">{context.t(field.unit)}</span>}
      rightSectionWidth={field.unit ? Math.max(40, context.t(field.unit).length * 9 + 18) : undefined}
      onFocus={(event) => { if (isExample && !field.kind.startsWith('date')) event.currentTarget.select(); }}
      onChange={(event) => change(field.id, event.currentTarget.value)} />;
  }

  const checkboxes = checks.length > 0 && <div className="checkbox-group quick-checks">
    {checks.map((field) => <Checkbox key={field.id} label={context.t(field.label)} checked={values[field.id] === '1'}
      onChange={(event) => change(field.id, event.currentTarget.checked ? '1' : '0')} />)}
  </div>;
  const errorBox = error && <ToolError id={fieldError.errorId} live message={context.t(error)} />;
  const note = output?.note && <p className="hint">{context.t(output.note)}</p>;
  const table = output?.table && (output.table.rows.length
    ? <div className="table-scroll quick-table" tabIndex={0} role="region" aria-label={t('quick.table')}>
      <Table striped withTableBorder>
        <Table.Thead><Table.Tr>{output.table.head.map((head, index) => <Table.Th key={index}>{context.t(head)}</Table.Th>)}</Table.Tr></Table.Thead>
        <Table.Tbody>{output.table.rows.slice(0, 500).map((row, index) => <Table.Tr key={index}>
          {row.map((cell, column) => <Table.Td key={column}>{cell}</Table.Td>)}
        </Table.Tr>)}</Table.Tbody>
      </Table>
      {output.table.rows.length > 500 && <p className="hint">{t('quick.more', { count: output.table.rows.length - 500 })}</p>}
    </div>
    : <p className="hint" role="status">{t('quick.noMatch')}</p>);
  const actions = <ToolActions clipboard={clipboard} copyValue={copyText} onCopy={keep}
    primary={mode.generate && !mode.live ? { label: t('quick.generate'), type: 'submit' } : undefined}
    onClear={mode.wide && !hasInput ? undefined : clear} clearDisabled={!hasInput}>
    {output?.file && output.text && <FileButton text={output.text} {...output.file} />}
    {hasExample && <ExampleButton onClick={() => { setTyped({}); setRestored(undefined); setIsExample(true); clipboard.reset(); }} />}
  </ToolActions>;

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => { event.preventDefault(); if (mode.generate) generate(); }}>
    {modes.length > 1 && <div className="tool-options quick-mode">
      <Select label={t('quick.mode')} value={mode.id} searchable={modes.length > 12}
        data={modes.map(({ id }) => ({ value: id, label: t(entryNameKey(id as EntryId)) }))}
        onChange={(id) => { if (id) openMode(id); }} />
    </div>}
    {calculator
      ? <div className="calculator">
        <div className="calculator-fields">{settings.map(control)}{checkboxes}</div>
        <div className="calculator-results">
          <div role={mode.tick ? undefined : 'status'} className="calculator-live">
            {output?.preview && <CssPreview {...output.preview} />}
            {output?.svg && <SvgPreview {...output.svg} alt={context.t(output.svg.alt)} />}
            {output?.rows?.length ? <>
              <div className="result-hero">
                <span className="result-label">{context.t(output.rows[0][0])}</span>
                <output className="result-value">{output.rows[0][1]}</output>
                <Button type="button" variant="subtle" className="chrome-icon copy-icon" aria-label={t('common.copyValue', { label: context.t(output.rows[0][0]) })}
                  onClick={() => { void clipboard.copy(output.rows![0][1]); keep(); }}><Copy size={16} aria-hidden="true" /></Button>
              </div>
              {output.rows.length > 1 && <dl className="result-tiles">{output.rows.slice(1).map(([label, value], index) =>
                <div key={index}><dt>{context.t(label)}</dt><dd>{value}</dd></div>)}</dl>}
            </> : !error && !styled && <p className="result-empty">{t('quick.fillIn')}</p>}
          </div>
          {output?.text && <Textarea className="quick-code" label={t('common.output')} readOnly value={output.text} spellCheck={false} classNames={{ input: 'mono-input' }} {...outputRows(output.text, 2, 14)} />}
          {errorBox}{note}
        </div>
      </div>
      : <>
        {settings.length > 0 && <div className="tool-options quick-options">{settings.map(control)}</div>}
        {checkboxes}
        {(area || showOutput) && <div className={areas.length + (showOutput ? 1 : 0) > 1 ? 'editors' : undefined}>
          {areas.map(control)}
          {showOutput &&
            <Textarea label={t('common.output')} readOnly value={output?.text ?? ''} spellCheck={false} classNames={{ input: 'mono-input' }}
              {...(area ? { rows: 12 } : outputRows(output?.text ?? '', 2, 14))} />}
        </div>}
        {output?.preview && <CssPreview {...output.preview} />}
        {output?.svg && <SvgPreview {...output.svg} alt={context.t(output.svg.alt)} />}
        {output?.html !== undefined && <HtmlPreview html={output.html} />}
        {output?.rows && <ValueRows rows={output.rows.map(([label, value], index) => ({ id: String(index), label: context.t(label), value }))}
          label={t('quick.results')} clipboard={clipboard} onCopy={keep} />}
        {errorBox}{note}
      </>}
    {!mode.wide && actions}
    {table}
    {mode.wide && actions}
  </Paper>;
}
