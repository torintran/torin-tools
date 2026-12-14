import { Button, Checkbox, Paper, Table, Textarea, TextInput } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { outputRows } from '../../shared/autosize.ts';
import { createWorkerRunner, WorkerSupersededError, WorkerTimeoutError } from '../../shared/run-in-worker.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import {
  allFlags, compile, maxMatches, maxPatternLength, maxTextLength, RegexSyntaxError, segments, supportedFlags,
  type RegexJob, type RegexResult,
} from './regex.ts';
import RegexWorker from './worker.ts?worker';

const timeoutMs = 1000;
const delayMs = 150;
const flagPattern = /^(?!.*(.).*\1)[dgimsuvy]*$/;
const cheatSheet = [
  ['.', 'any'], ['\\d \\w \\s', 'classes'], ['\\D \\W \\S', 'negated'], ['[abc] [^abc] [a-z]', 'set'],
  ['^ $', 'anchors'], ['\\b \\B', 'boundary'], ['* + ?', 'quantifiers'], ['{2} {2,} {2,5}', 'counts'],
  ['*? +? ??', 'lazy'], ['(abc)', 'group'], ['(?<name>abc)', 'named'], ['(?:abc)', 'nonCapturing'],
  ['\\1 \\k<name>', 'backreference'], ['a|b', 'alternation'], ['(?=a) (?!a)', 'lookahead'], ['(?<=a) (?<!a)', 'lookbehind'],
  ['\\p{L} \\p{Lu}', 'unicode'], ['$1 $<name> $& $$', 'replacement'],
] as const;

/** A pattern with two groups, text with two matches, and a replacement that uses both groups. */
const sample = {
  pattern: '([\\w.+-]+)@([\\w-]+\\.[\\w.]+)',
  text: 'Contact: alice@example.com\nSupport: help@torin.dev\nNo email on this line.',
  replacement: '$1 [at] $2',
};

type Outcome = { result: RegexResult; error?: undefined } | { result?: undefined; error: { kind: 'syntax'; detail: string } | { kind: 'timeout' | 'failed' } };

export default function RegexTester() {
  const t = useT();
  const [options, setOption] = useToolOptions({ mode: ['match', 'replace'], flags: (value: string) => flagPattern.test(value) },
    { mode: 'match', flags: 'g' });
  const patternInput = useToolInput(sample.pattern);
  const textInput = useToolInput(sample.text);
  const replacementInput = useToolInput(sample.replacement);
  const pattern = patternInput.value;
  const text = textInput.value;
  const replacement = replacementInput.value;
  const [outcome, setOutcome] = useState<Outcome>();
  const [running, setRunning] = useState(false);
  const clipboard = useClipboard();
  const runner = useMemo(() => createWorkerRunner<RegexJob, RegexResult>(() => new RegexWorker(), timeoutMs), []);
  const available = useMemo(supportedFlags, []);
  const flags = allFlags.filter((flag) => options.flags.includes(flag) && available.includes(flag)).join('');
  const isReplace = options.mode === 'replace';

  useEffect(() => () => runner.dispose(), [runner]);

  // Syntax errors are found on the page right away; matching waits for a short pause and runs in the worker.
  const syntaxError = useMemo(() => {
    if (!pattern) return undefined;
    try { compile(pattern, flags); return undefined; } catch (error) { return error instanceof RegexSyntaxError ? error.detail : 'invalid'; }
  }, [pattern, flags]);

  useEffect(() => {
    clipboard.reset();
    if (!pattern || syntaxError) { runner.cancel(); setOutcome(undefined); setRunning(false); return; }
    const job: RegexJob = { pattern, flags, text, replacement: isReplace ? replacement : undefined };
    setRunning(true);
    const timer = setTimeout(() => {
      runner.run(job).then((result) => {
        setOutcome({ result });
        setRunning(false);
      }, (error: unknown) => {
        if (error instanceof WorkerSupersededError) return;
        setOutcome({ error: { kind: error instanceof WorkerTimeoutError ? 'timeout' : 'failed' } });
        setRunning(false);
      });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [pattern, flags, text, replacement, isReplace, syntaxError, runner]); // eslint-disable-line react-hooks/exhaustive-deps

  const result = outcome?.result;
  const patternField = useFieldError(Boolean(syntaxError));
  const output = isReplace ? result?.replaced ?? '' : '';
  const parts = result ? segments(text, result.matches) : [];

  const history = useToolHistory('regex-tester', {
    restore(entry) {
      restoreOptions(entry, setOption, ['mode', 'flags'] as const);
      patternInput.set(entry.extra?.pattern ?? '');
      replacementInput.set(entry.extra?.replacement ?? '');
      textInput.set(entry.input ?? '');
      clipboard.reset();
    },
  });
  const allSample = patternInput.isExample && textInput.isExample && (!isReplace || replacementInput.isExample);
  /** Replace keeps the new text; Match keeps the matched values, one per line. */
  const historyOutput = !result ? '' : isReplace ? output : result.matches.map((match) => match.value).join('\n');
  const draft = () => ({
    action: options.mode, input: text, output: historyOutput,
    extra: { pattern, ...(isReplace ? { replacement } : {}) },
    options: { mode: options.mode, flags },
  });
  useIdleHistory(history, () => pattern && result && !allSample ? draft() : undefined, [result]);

  function toggleFlag(flag: string, checked: boolean) {
    const next = checked ? flags + flag : flags.replace(flag, '');
    // u and v cannot be combined; picking one clears the other.
    const cleaned = flag === 'u' && checked ? next.replace('v', '') : flag === 'v' && checked ? next.replace('u', '') : next;
    setOption('flags', allFlags.filter((name) => cleaned.includes(name)).join(''));
  }

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
    <ToolNote>{t('regex.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('regex.modeLabel')}>
      {(['match', 'replace'] as const).map((next) => <Button key={next} type="button"
        variant={next === options.mode ? 'filled' : 'subtle'} aria-pressed={next === options.mode}
        onClick={() => setOption('mode', next)}>
        {t(('regex.mode.' + next) as MessageKey)}
      </Button>)}
    </div>
    <TextInput label={t('regex.pattern')} value={pattern} description={t('regex.patternHint')} {...patternInput.fieldProps()} maxLength={maxPatternLength}
      spellCheck={false} autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input' }}
      leftSection={<span aria-hidden="true" className="regex-slash">/</span>}
      rightSection={<span aria-hidden="true" className="regex-slash">/{flags}</span>} rightSectionWidth={Math.max(40, 16 + flags.length * 9)}
      {...patternField.inputProps} onChange={(event) => patternInput.set(event.currentTarget.value)} />
    {syntaxError && <ToolError id={patternField.errorId} live message={t('regex.error.syntax')} hint={<code>{syntaxError}</code>} />}
    <fieldset className="checkbox-group regex-flags">
      <legend>{t('regex.flags')}</legend>
      {allFlags.filter((flag) => available.includes(flag)).map((flag) => <Checkbox key={flag}
        label={<><code>{flag}</code> {t(('regex.flag.' + flag) as MessageKey)}</>}
        checked={flags.includes(flag)} onChange={(event) => toggleFlag(flag, event.currentTarget.checked)} />)}
    </fieldset>
    <Textarea label={t('regex.text')} value={text} {...textInput.fieldProps()} maxLength={maxTextLength} spellCheck={false} autoCapitalize="off"
      autoCorrect="off" className="compact-editor" classNames={{ input: 'code-input' }} placeholder={t('regex.textPlaceholder')}
      onChange={(event) => textInput.set(event.currentTarget.value)} />
    {isReplace && <TextInput label={t('regex.replacement')} value={replacement} description={t('regex.replacementHint')} {...replacementInput.fieldProps()}
      maxLength={maxPatternLength} spellCheck={false} autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input' }}
      onChange={(event) => replacementInput.set(event.currentTarget.value)} />}
    <ToolActions clearDisabled={!pattern && !text && !replacement}
      onClear={() => { patternInput.clear(); textInput.clear(); replacementInput.clear(); }}>
      <ExampleButton onClick={() => { patternInput.loadExample(); textInput.loadExample(); replacementInput.loadExample(); }} />
    </ToolActions>
    {outcome?.error && <ToolError live message={t(outcome.error.kind === 'timeout' ? 'regex.error.timeout' : 'regex.error.failed',
      { seconds: timeoutMs / 1000 })} hint={outcome.error.kind === 'timeout' ? t('regex.error.timeoutHint') : undefined} />}
    {pattern && !syntaxError && <p className="hint" role="status">
      {running && !result ? t('common.working') : result ? t(result.matches.length === 1 ? 'regex.count.one' : 'regex.count',
        { count: result.matches.length.toLocaleString(), groups: result.groupCount }) : ''}
    </p>}
    {result?.truncated && <ToolWarning>{t('regex.truncated', { max: maxMatches.toLocaleString() })}</ToolWarning>}
    {result?.firstOnly && result.matches.length > 0 && <p className="hint">{t('regex.firstOnly')}</p>}
    {isReplace
      ? <>
        <Textarea label={t('common.output')} readOnly value={output} spellCheck={false} {...outputRows(output, 3, 14)}
          classNames={{ input: 'mono-input' }} />
        <ToolActions copyValue={output} clipboard={clipboard} onCopy={() => { if (!allSample) history.commit(draft()); }} />
      </>
      : result && result.matches.length > 0 && <>
        <section className="regex-preview-block" aria-labelledby="regex-preview-title">
          <h2 id="regex-preview-title" className="section-label">{t('regex.highlighted')}</h2>
          <pre className="regex-preview">{parts.map((part, index) => part.match === undefined
            ? part.text
            : <mark key={index} data-alt={part.match % 2 ? '' : undefined}>{part.text}</mark>)}</pre>
        </section>
        <div className="table-scroll">
          <Table className="regex-table" withTableBorder striped>
            <caption className="section-label">{t('regex.matches')}</caption>
            <Table.Thead><Table.Tr>
              <Table.Th scope="col">#</Table.Th>
              <Table.Th scope="col">{t('regex.position')}</Table.Th>
              <Table.Th scope="col">{t('regex.match')}</Table.Th>
              {result.groupCount > 0 && <Table.Th scope="col">{t('regex.groups')}</Table.Th>}
            </Table.Tr></Table.Thead>
            <Table.Tbody>{result.matches.slice(0, 200).map((match, index) => <Table.Tr key={index}>
              <Table.Td>{index + 1}</Table.Td>
              <Table.Td className="nowrap">{match.index}–{match.end}</Table.Td>
              <Table.Td><code className="break-all">{match.value || <em>{t('regex.empty')}</em>}</code></Table.Td>
              {result.groupCount > 0 && <Table.Td>
                <dl className="regex-groups">{match.groups.map((group, at) => <div key={at}>
                  <dt>{group.name ?? at + 1}</dt>
                  <dd><code className="break-all">{group.value ?? <em>{t('regex.unmatched')}</em>}</code></dd>
                </div>)}</dl>
              </Table.Td>}
            </Table.Tr>)}</Table.Tbody>
          </Table>
        </div>
        {result.matches.length > 200 && <p className="hint">{t('regex.tableLimit', { shown: 200 })}</p>}
      </>}
    <details className="tool-note regex-cheatsheet">
      <summary>{t('regex.cheatSheet')}</summary>
      <dl className="tool-note-body regex-groups">{cheatSheet.map(([syntax, key]) => <div key={key}>
        <dt><code>{syntax}</code></dt><dd>{t(('regex.cheat.' + key) as MessageKey)}</dd>
      </div>)}</dl>
    </details>
  </Paper>;
}
