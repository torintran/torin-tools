import { Paper, Textarea } from '@mantine/core';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { useEffect, useRef, useState } from 'react';
import { useToolHistory } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { JwtKeyFields, selectedKey, type KeyFieldsState } from './key-fields.tsx';
import { isJwtAlgorithm, signJwt } from './signature.ts';

const initialHeader = '{\n  "typ": "JWT"\n}';
const initialPayload = '{\n  "sub": "example-user"\n}';
const initialKey: KeyFieldsState = { algorithm: 'HS256', key: '', secretFormat: 'text' };

export function JwtEncoder() {
  const t = useT();
  const [header, setHeader] = useState(initialHeader);
  const [payload, setPayload] = useState(initialPayload);
  const [fields, setFields] = useState(initialKey);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const clipboard = useClipboard();
  const generation = useRef(0);

  useEffect(() => () => { generation.current++; }, []);

  // The signing key is kept too: history is opt-in and stays in this browser.
  const history = useToolHistory('jwt', {
    accepts: (entry) => entry.action === 'sign',
    restore(entry) {
      generation.current++;
      setBusy(false);
      setHeader(entry.extra?.header ?? initialHeader);
      setPayload(entry.extra?.payload ?? initialPayload);
      const algorithm = entry.options?.algorithm;
      setFields({
        algorithm: isJwtAlgorithm(algorithm) ? algorithm : initialKey.algorithm,
        key: entry.extra?.key ?? '',
        secretFormat: entry.options?.secretFormat === 'base64url' ? 'base64url' : 'text',
      });
      setError('');
      clipboard.reset();
      setToken(entry.output ?? '');
    },
  });

  function clearResult() {
    setToken('');
    setError('');
    clipboard.reset();
  }

  async function sign(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const current = ++generation.current;
    clearResult();
    setBusy(true);
    try {
      const signed = await signJwt(header, payload, fields.algorithm, selectedKey(fields));
      if (current === generation.current) {
        setToken(signed);
        history.commit({
          action: 'sign', output: signed,
          extra: { header, payload, key: fields.key },
          options: { algorithm: fields.algorithm, secretFormat: fields.secretFormat },
        });
      }
    } catch (failure) {
      if (current === generation.current) setError(failure instanceof Error ? failure.message : t('jwt.signFailed'));
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={sign}>
    <div className="editors">
      <Textarea label={t('jwt.headerJson')} value={header} maxLength={128_000} disabled={busy} spellCheck={false}
        aria-describedby="jwt-alg-hint" onChange={(event) => { setHeader(event.target.value); clearResult(); }} />
      <Textarea label={t('jwt.payloadJson')} value={payload} maxLength={1_000_000} disabled={busy} spellCheck={false}
        onChange={(event) => { setPayload(event.target.value); clearResult(); }} />
    </div>
    <p className="hint" id="jwt-alg-hint">{t('jwt.algHint')}</p>
    <div className="jwt-key-panel">
      <JwtKeyFields fields={fields} onChange={(next) => { setFields(next); clearResult(); }} usage="sign" disabled={busy} />
    </div>
    {error && <ToolError message={error} />}
    <ToolActions primary={{ label: t('jwt.sign'), busy }} copyValue={token} copyLabel={t('jwt.copyToken')}
      clipboard={clipboard} clearDisabled={busy}
      onClear={() => {
        setHeader(initialHeader);
        setPayload(initialPayload);
        setFields(initialKey);
        clearResult();
      }} />
    {token && <div className="jwt-key-panel">
      <Textarea label={t('jwt.encoded')} className="compact-editor" readOnly value={token} spellCheck={false} />
    </div>}
  </Paper>;
}
