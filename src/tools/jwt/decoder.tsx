import { Alert, Button, Code, Paper, Textarea } from '@mantine/core';
import { ShieldCheck } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { decodeJwt, inspectFields, JwtError, jwtFromInput } from './codec.ts';
import { useSampleInput } from '../../shared/use-sample-input.ts';
import { JwtKeyFields, selectedKey, type KeyFieldsState } from './key-fields.tsx';
import { exampleJwt, isJwtAlgorithm, verifyJwtSignature, type JwtAlgorithm } from './signature.ts';

const claimKeys = new Set([
  'alg', 'typ', 'cty', 'kid', 'iss', 'sub', 'aud', 'exp', 'nbf', 'iat', 'jti',
]);

const algKeys = new Set([
  'HS256', 'HS384', 'HS512', 'RS256', 'RS384', 'RS512', 'PS256', 'PS384', 'PS512',
  'ES256', 'ES384', 'ES512', 'ES256K', 'EdDSA', 'Ed25519', 'Ed448',
]);

/** Fixed HS256 example (expires 2100), signed with `sampleKey` so Verify works on first view. */
const sampleToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkphbmUgRG9lIiwiaXNzIjoiaHR0cHM6Ly90b29scy50b3JpbnRyYW4uY29tIiwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjQxMDI0NDQ4MDB9.8h3na42MCbpOP0dk5dm3Fxgxx7jg1iUpRyeypRbRruY';
const sampleKey = 'torin-tools-demo-secret-change-me';

export function JwtDecoder() {
  const t = useT();
  const tokenInput = useSampleInput('jwt:token', sampleToken);
  const token = tokenInput.value;
  const setToken = tokenInput.set;
  const [display, setDisplay] = useState<'json' | 'fields'>('json');
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<JwtAlgorithm>();
  const [key, setKey] = useState(() => tokenInput.isSample ? sampleKey : '');
  /** A pasted token replaces the example; drop the example key with it so Verify does not use it. */
  function leaveSample() { if (key === sampleKey) setKey(''); }
  const [secretFormat, setSecretFormat] = useState<KeyFieldsState['secretFormat']>('text');
  const [error, setError] = useState('');
  const [verification, setVerification] = useState<{ weakKey: boolean }>();
  const [busy, setBusy] = useState(false);
  const [emptyPrompt, setEmptyPrompt] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const clipboard = useClipboard();
  const generation = useRef(0);

  useEffect(() => () => { generation.current++; }, []);

  const deferredToken = useDeferredValue(token);
  const describe = (failure: unknown) => failure instanceof JwtError
    ? t(('jwt.error.' + failure.code) as MessageKey, { count: failure.parts })
    : failure instanceof Error ? failure.message : t('jwt.invalid');
  const inspected = useMemo(() => {
    if (!deferredToken.trim()) return;
    try { return { decoded: decodeJwt(deferredToken), error: '' }; }
    catch (failure) { return { error: describe(failure) }; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredToken, t]);
  const result = token === deferredToken ? inspected : undefined;
  const bearerStripped = jwtFromInput(token).stripped;
  const decoded = result?.decoded;
  const tokenAlgorithm = decoded?.header.alg;
  const algorithm = selectedAlgorithm ?? (isJwtAlgorithm(tokenAlgorithm) ? tokenAlgorithm : 'HS256');

  const history = useToolHistory('jwt', {
    accepts: (entry) => entry.action !== 'sign',
    restore(entry) {
      generation.current++;
      setBusy(false);
      setToken(entry.input ?? '');
      setKey(entry.extra?.key ?? '');
      const saved = entry.options?.algorithm;
      setSelectedAlgorithm(isJwtAlgorithm(saved) ? saved : undefined);
      setSecretFormat(entry.options?.secretFormat === 'base64url' ? 'base64url' : 'text');
      clearResult();
    },
  });
  const decodedText = decoded ? JSON.stringify({ header: decoded.header, payload: decoded.payload }, null, 2) : '';
  /** Keeps the token, its decoded parts and, once given, the verification key. */
  const draft = (action: 'decode' | 'verify') => ({
    action, input: token, output: decodedText,
    ...(key ? { extra: { key } } : {}),
    options: { algorithm, secretFormat },
  });
  const keep = () => { if (decodedText && !tokenInput.isSample) history.commit(draft('decode')); };
  useIdleHistory(history, () => decodedText && !tokenInput.isSample ? draft('decode') : undefined, [decodedText]);

  function clearResult() {
    setError('');
    setVerifyError('');
    setEmptyPrompt(false);
    setVerification(undefined);
    clipboard.reset();
  }

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!token.trim()) { setEmptyPrompt(true); return; }
    try {
      decodeJwt(token);
      setError('');
      keep();
    } catch (failure) {
      setError(describe(failure));
    }
  }

  async function verify() {
    if (busy) return;
    const current = ++generation.current;
    clearResult();
    setBusy(true);
    try {
      const verified = await verifyJwtSignature(token, algorithm, selectedKey({ algorithm, key, secretFormat }));
      if (current === generation.current) {
        setVerification(verified);
        if (!tokenInput.isSample) history.commit(draft('verify'));
      }
    } catch (failure) {
      if (current === generation.current) setVerifyError(failure instanceof Error ? failure.message : t('jwt.verifyFailed'));
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }

  async function generateExample() {
    if (busy) return;
    const current = ++generation.current;
    clearResult();
    setBusy(true);
    try {
      const demo = await exampleJwt();
      if (current === generation.current) {
        setToken(demo.token);
        setKey(demo.key);
        setSecretFormat('base64url');
        setSelectedAlgorithm('HS256');
      }
    } catch {
      if (current === generation.current) setError(t('jwt.exampleFailed'));
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }

  function claimLabel(name: string, fallback?: string) {
    if (claimKeys.has(name)) return t(('jwt.claim.' + name) as MessageKey);
    return fallback;
  }

  function algorithmLabel(value: string | undefined, fallback?: string) {
    if (value && algKeys.has(value)) return t(('jwt.alg.' + value) as MessageKey);
    return fallback;
  }

  const tokenError = error || result?.error || '';
  const field = useFieldError(Boolean(tokenError));

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off">
    <Textarea label={t('jwt.token')} value={token}
      {...tokenInput.fieldProps(() => { leaveSample(); clearResult(); }, bearerStripped ? t('jwt.bearerStripped') : undefined)} maxLength={1_000_000} spellCheck={false} autoCapitalize="off" autoCorrect="off"
      className="compact-editor" disabled={busy} placeholder={t('jwt.tokenPlaceholder')} {...field.inputProps}
      onChange={(event) => { setToken(event.target.value); leaveSample(); clearResult(); }} />
    {tokenError && <ToolError id={field.errorId} live={!error} message={tokenError}
      hint={result?.error ? t('jwt.errorHint') : undefined} />}
    {emptyPrompt && !token && <p className="hint" role="status">{t('jwt.empty')}</p>}
    <ToolActions primary={{ label: t('jwt.decode'), busy }} clipboard={clipboard}
      copyValue={token} copyLabel={t('jwt.copyToken')} onCopy={keep}
      onClear={() => {
        tokenInput.clear(); setKey(''); setSelectedAlgorithm(undefined); setSecretFormat('text'); clearResult();
      }} clearDisabled={busy || (!token && !key)}>
      <Button type="button" disabled={busy} onClick={() => void generateExample()}>{t('jwt.example')}</Button>
    </ToolActions>
    {decoded && (verification
      ? <Alert className="notice jwt-status" role="status" icon={<ShieldCheck size={18} aria-hidden="true" />}>
        {verification.weakKey ? t('jwt.verifiedWeak') : t('jwt.verified')}
      </Alert>
      : <ToolWarning>{t('jwt.unverified')}</ToolWarning>)}
    {decoded && <>
      <div className="segmented jwt-display" role="group" aria-label={t('jwt.display')}>
        <Button type="button" variant={display === 'json' ? 'filled' : 'subtle'} aria-pressed={display === 'json'} onClick={() => setDisplay('json')}>{t('jwt.json')}</Button>
        <Button type="button" variant={display === 'fields' ? 'filled' : 'subtle'} aria-pressed={display === 'fields'} onClick={() => setDisplay('fields')}>{t('jwt.fields')}</Button>
      </div>
      <div className="editors">{(['header', 'payload'] as const).map((section) =>
        <section key={section}>
          <div className="jwt-result-heading">
            <h2>{t(section === 'header' ? 'jwt.header' : 'jwt.payload')}</h2>
            <Button type="button" variant="subtle" onClick={() => { void clipboard.copy(JSON.stringify(decoded[section], null, 2)); keep(); }}>
              {section === 'header' ? t('jwt.copyHeader') : t('jwt.copyPayload')}
            </Button>
          </div>
          {display === 'json' ? <Code block className="result-code">{JSON.stringify(decoded[section], null, 2)}</Code> :
            <dl className="jwt-fields">{inspectFields(section, decoded).map(({ name, label, value, detail }) =>
              <div key={name}>
                <dt><code>{name}</code> {claimLabel(name, label) && <span>{claimLabel(name, label)}</span>}</dt>
                <dd><Code block className="result-code">{JSON.stringify(value, null, 2)}</Code>
                  {detail && <span>{typeof value === 'string' && name === 'alg' ? algorithmLabel(value, detail) : detail}</span>}
                </dd>
              </div>)}</dl>}
        </section>)}</div>
      {display === 'json' && Object.keys(decoded.dates).length > 0 && <dl className="claims">{Object.entries(decoded.dates).map(([name, value]) =>
        <div key={name}><dt>{name} · UTC</dt><dd>{value}</dd></div>)}</dl>}
      <section className="jwt-key-panel" aria-labelledby="jwt-signature-heading">
        <h2 id="jwt-signature-heading">{t('jwt.signatureTitle')}</h2>
        {isJwtAlgorithm(tokenAlgorithm) ? <>
          <JwtKeyFields fields={{ algorithm, key, secretFormat }} onChange={(next) => {
            setSelectedAlgorithm(next.algorithm);
            setKey(next.key);
            setSecretFormat(next.secretFormat);
            clearResult();
          }} usage="verify" disabled={busy} />
          <div className="actions">
            <Button type="button" disabled={busy || !key.trim()} onClick={() => void verify()}>
              {busy ? t('common.working') : t('jwt.verify')}
            </Button>
          </div>
          {verifyError && <ToolError message={verifyError} />}
        </> : <p className="hint">{t('jwt.algInspectOnly')}</p>}
      </section>
    </>}
  </Paper>;
}
