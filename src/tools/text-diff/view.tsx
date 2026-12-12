import { Paper, Textarea } from '@mantine/core';
import { diffLines, type Change } from 'diff';
import { useState } from 'react';
import { useT } from '../../i18n/context.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { useSampleInput } from '../../shared/use-sample-input.ts';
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
  const beforeInput = useSampleInput('text-diff:before', sample.before);
  const afterInput = useSampleInput('text-diff:after', sample.after);
  const before = beforeInput.value;
  const after = afterInput.value;
  const [result, setResult] = useState<Change[] | undefined>(() =>
    beforeInput.isSample && afterInput.isSample ? diff(before, after) : undefined);
  const [failed, setFailed] = useState(false);
  const [emptyPrompt, setEmptyPrompt] = useState(false);

  function reset() { setResult(undefined); setFailed(false); setEmptyPrompt(false); }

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
    if (changes) setResult(changes);
    else setFailed(true);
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
      onClear={() => { beforeInput.clear(); afterInput.clear(); reset(); }} />
    {result && <DiffResult result={result} />}
  </Paper>;
}
