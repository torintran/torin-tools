import { Paper, Textarea } from '@mantine/core';
import { diffLines, type Change } from 'diff';
import { useState } from 'react';
import { useT } from '../../i18n/context.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { DiffResult } from './result.tsx';

const maxLength = 32_000;
const maxLines = 2_000;

export default function TextDiff() {
  const t = useT();
  const [before, setBefore] = useState('');
  const [after, setAfter] = useState('');
  const [result, setResult] = useState<Change[]>();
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
    const changes = diffLines(before, after, {
      stripTrailingCr: true, ignoreNewlineAtEof: true, timeout: 250, maxEditLength: 2_000,
    });
    if (changes) setResult(changes);
    else setFailed(true);
  }

  return <Paper component="form" className="panel" onSubmit={compare} autoComplete="off">
    <div className="editors">
      <Textarea label={t('textDiff.before')} maxLength={maxLength} value={before} spellCheck={false}
        placeholder={t('textDiff.placeholder.before')}
        onChange={(event) => { setBefore(event.currentTarget.value); reset(); }} />
      <Textarea label={t('textDiff.after')} maxLength={maxLength} value={after} spellCheck={false}
        placeholder={t('textDiff.placeholder.after')}
        onChange={(event) => { setAfter(event.currentTarget.value); reset(); }} />
    </div>
    {failed && <ToolError message={t('textDiff.limit')} />}
    {emptyPrompt && <p className="hint" role="status">{t('textDiff.empty')}</p>}
    <ToolActions primary={{ label: t('textDiff.compare') }} clearDisabled={!before && !after}
      onClear={() => { setBefore(''); setAfter(''); reset(); }} />
    {result && <DiffResult result={result} />}
  </Paper>;
}
