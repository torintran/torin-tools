import { Alert, Button, Paper, TextInput } from '@mantine/core';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { useEffect, useState } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { lookupMac, normalizeMac } from './lookup.ts';

const example = 'C8:5C:E2:7A:BC:DE';

export default function MacLookup() {
  const t = useT();
  const [input, setInput] = useState(example);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Awaited<ReturnType<typeof lookupMac>>>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const clipboard = useClipboard();
  const hex = normalizeMac(input);

  useEffect(() => {
    if (!hex) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setBusy(true);
      void lookupMac(hex).then((value) => {
        if (active) setResult(value);
      }).catch(() => {
        if (active) setFailed(true);
      }).finally(() => {
        if (active) setBusy(false);
      });
    }, 180);
    return () => { active = false; window.clearTimeout(timer); };
  }, [hex, retry]);

  const history = useToolHistory('mac-address-lookup', { restore(entry) { change(entry.input ?? ''); } });
  const historyOutput = !result ? '' : result.kind === 'match' ? result.organization + ' (' + result.prefix + ')' : t(`macLookup.${result.kind}`);
  // Only lookups of the user's own addresses are kept, not the example.
  useIdleHistory(history, () => historyOutput && input !== example ? { action: 'lookup', input: input.trim(), output: historyOutput } : undefined, [historyOutput]);

  function change(value: string) {
    setInput(value);
    if (normalizeMac(value) === hex) return;
    setResult(undefined);
    setFailed(false);
    setBusy(false);
    clipboard.reset();
  }

  return <Paper className="panel">
    <TextInput label={t('macLookup.input')} description={input === example ? t('macLookup.hint') : t('macLookup.hintPlain')} placeholder={example}
      value={input} autoComplete="off" maxLength={32} spellCheck={false}
      error={input.trim() && !hex ? t('macLookup.invalid') : undefined}
      onChange={(event) => change(event.currentTarget.value)} />
    {busy && <p className="hint" role="status">{t('macLookup.loading')}</p>}
    {failed && <ToolError message={t('macLookup.failed')}
      fix={{ label: t('macLookup.search'), onClick: () => { setFailed(false); setRetry(retry + 1); } }} />}
    {result && <Alert className="notice mac-result" role="status">{result.kind === 'match'
      ? t('macLookup.match', { organization: result.organization, prefix: result.prefix })
      : t(`macLookup.${result.kind}`)}</Alert>}
    <ToolActions auto autoLabel={t('macLookup.auto')} clipboard={clipboard}
      copyValue={result?.kind === 'match' ? result.organization : ''} copyLabel={t('macLookup.copy')}
      onClear={() => change('')} clearDisabled={!input}>
      {input !== example && <Button type="button" onClick={() => change(example)}>{t('macLookup.example')}</Button>}
    </ToolActions>
  </Paper>;
}
