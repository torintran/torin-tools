import { Paper, Textarea } from '@mantine/core';
import { diffLines, type Change } from 'diff';
import { useState } from 'react';
import { useToolHistory } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import { DiffResult } from './result.tsx';

const maxLength = 32_000;
const maxLines = 2_000;

/** Two short versions with one changed, one removed and one added line, compared on first view. */
const sample = {
  before: 'name: Torin Tools\nversion: 0.6.0\nlicense: Apache-2.0\ntelemetry: none\n',
  after: 'name: Torin Tools\nversion: 0.7.0\nlicense: Apache-2.0\noffline: true\n',
};

function diff(before: string, after: string) {
  return diffLines(before, after, { stripTrailingCr: true, ignoreNewlineAtEof: true, timeout: 250, maxEditLength: 2_000 });
}

export default function TextDiff() {
  const t = useT();
  const beforeInput = useToolInput(sample.before);
  const afterInput = useToolInput(sample.after);
  const before = beforeInput.value;
  const after = afterInput.value;
  const [result, setResult] = useState<Change[] | undefined>();
  const [failed, setFailed] = useState(false);
  const [emptyPrompt, setEmptyPrompt] = useState(false);

  function reset() { setResult(undefined); setFailed(false); setEmptyPrompt(false); }

  const history = useToolHistory('text-diff', {
    restore(entry) {
      beforeInput.set(entry.input ?? '');
      afterInput.set(entry.extra?.after ?? '');
      reset();
      const changes = diff(entry.input ?? '', entry.extra?.after ?? '');
      if (changes) setResult(changes);
    },
  });

  function compare(event: React.FormEvent) {
    event.preventDefault();
    reset();
    if (!before && !after) {
      setEmptyPrompt(true);
      return;
    }
    if (before.split('\n').length > maxLines || after.split('\n').length > maxLines) {
      setFailed(true);
      return;
    }
    const changes = diff(before, after);
    if (!changes) { setFailed(true); return; }
    setResult(changes);
    // The changes as a unified-style listing: "+" added, "-" removed, " " unchanged.
    const listing = changes.flatMap((change) => change.value.replace(/\r?\n$/, '').split(/\r?\n/)
      .map((line) => (change.added ? '+ ' : change.removed ? '- ' : '  ') + line)).join('\n');
    if (!beforeInput.isExample || !afterInput.isExample) history.commit({ action: 'compare', input: before, output: listing, extra: { after } });
  }

  return <Paper component="form" className="panel" onSubmit={compare} autoComplete="off">
    <div className="editors">
      <Textarea label={t('textDiff.before')} maxLength={maxLength} value={before} {...beforeInput.fieldProps(reset)} spellCheck={false}
        placeholder={t('textDiff.placeholder.before')}
        onChange={(event) => { beforeInput.set(event.currentTarget.value); reset(); }} />
      <Textarea label={t('textDiff.after')} maxLength={maxLength} value={after} {...afterInput.fieldProps(reset)} spellCheck={false}
        placeholder={t('textDiff.placeholder.after')}
        onChange={(event) => { afterInput.set(event.currentTarget.value); reset(); }} />
    </div>
    {failed && <ToolError message={t('textDiff.limit')} />}
    {emptyPrompt && <p className="hint" role="status">{t('textDiff.empty')}</p>}
    <ToolActions primary={{ label: t('textDiff.compare') }} clearDisabled={!before && !after}
      onClear={() => { beforeInput.clear(); afterInput.clear(); reset(); }}>
      <ExampleButton onClick={() => {
        beforeInput.loadExample(); afterInput.loadExample(); reset();
        setResult(diff(sample.before, sample.after));
      }} />
    </ToolActions>
    {result && <DiffResult result={result} />}
  </Paper>;
}
