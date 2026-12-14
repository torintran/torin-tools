import { Alert, Badge, Button, Paper, Textarea } from '@mantine/core';
import { ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { useDeferredValue, useEffect, useRef, useState, type ReactNode } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { FileDropzone } from '../../shared/file-dropzone.tsx';
import { ExampleButton } from '../../shared/example-button.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { generateCsr } from '../csr/generate.ts';
import { CsrInputError, inspectCsr, maxInputLength, type CsrInfo } from './inspect.ts';

const labelledFields = new Set(['CN', 'O', 'OU', 'L', 'ST', 'C', 'E', 'DC']);
const sanTypes = new Set(['dns', 'ip', 'email', 'url', 'upn', 'dn', 'guid', 'id']);

type Source = { kind: 'text'; value: string } | { kind: 'file'; value: Uint8Array };

function Row({ name, label, children, critical }: { name: string; label?: string; children: ReactNode; critical?: boolean }) {
  const t = useT();
  return <div>
    <dt><code>{name}</code>{label && <span>{label}</span>}
      {critical && <Badge size="sm" variant="light" color="orange">{t('csrDecoder.critical')}</Badge>}</dt>
    <dd>{children}</dd>
  </div>;
}

export default function CsrDecoder() {
  const t = useT();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File>();
  const [source, setSource] = useState<Source>();
  const [result, setResult] = useState<{ source: Source; info?: CsrInfo; error?: string }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const clipboard = useClipboard();
  const generation = useRef(0);
  /** The generated example is not kept in history. */
  const [isExample, setIsExample] = useState(false);

  const deferredSource = useDeferredValue(source);

  useEffect(() => {
    const current = ++generation.current;
    if (!deferredSource || (deferredSource.kind === 'text' && !deferredSource.value.trim())) {
      setResult(undefined);
      return;
    }
    inspectCsr(deferredSource.value).then((info) => {
      if (current !== generation.current) return;
      setResult({ source: deferredSource, info });
    }, (failure: unknown) => {
      if (current !== generation.current) return;
      setResult({ source: deferredSource, error: errorMessage(failure) });
    });
  }, [deferredSource]);

  useEffect(() => () => { generation.current++; }, []);

  function errorMessage(failure: unknown) {
    if (failure instanceof CsrInputError) {
      if (failure.code === 'notCsr') return t('csrDecoder.error.notCsr', { label: failure.label ?? '' });
      return t(('csrDecoder.error.' + failure.code) as MessageKey);
    }
    return t('csrDecoder.error.invalid');
  }

  function clear() {
    generation.current++;
    setIsExample(false);
    setText('');
    setFile(undefined);
    setSource(undefined);
    setResult(undefined);
    setNotice('');
    clipboard.reset();
  }

  async function chooseFile(next: File | null) {
    setNotice('');
    clipboard.reset();
    setFile(next ?? undefined);
    if (!next) {
      setSource(text ? { kind: 'text', value: text } : undefined);
      return;
    }
    if (next.size > maxInputLength) {
      setSource(undefined);
      setResult(undefined);
      setNotice(t('csrDecoder.error.tooLarge'));
      return;
    }
    const bytes = new Uint8Array(await next.arrayBuffer());
    setText('');
    setIsExample(false);
    setSource({ kind: 'file', value: bytes });
  }

  async function example() {
    if (busy) return;
    if (!globalThis.crypto?.subtle) {
      setNotice(t('csr.secureContext'));
      return;
    }
    setBusy(true);
    try {
      const { csr } = await generateCsr({ CN: 'tools.example.com', O: 'Example Org', C: 'VN' },
        ['tools.example.com', 'www.example.com'], 2048);
      setFile(undefined);
      setNotice('');
      setText(csr);
      setIsExample(true);
      setSource({ kind: 'text', value: csr });
    } catch {
      setNotice(t('csr.failed'));
    } finally {
      setBusy(false);
    }
  }

  const current = result && result.source === source ? result : undefined;
  const info = current?.info;

  const errorText = notice || current?.error;
  const field = useFieldError(Boolean(current?.error));

  function report(csr: CsrInfo) {
    const lines = [
      t('csrDecoder.subject') + ': ' + (csr.subjectText || '—'),
      t('csrDecoder.san') + ': ' + (csr.sans.map(({ type, value }) => type.toUpperCase() + ':' + value).join(', ') || '—'),
      t('csrDecoder.publicKey') + ': ' + [csr.publicKey.algorithm, csr.publicKey.bits && t('csrDecoder.bits', { bits: csr.publicKey.bits }),
        csr.publicKey.curve].filter(Boolean).join(' '),
      'SHA-256: ' + csr.publicKey.sha256,
      t('csrDecoder.signature') + ': ' + csr.signatureAlgorithm + ' (' + t(('csrDecoder.signatureShort.' + csr.signature) as MessageKey) + ')',
    ];
    if (csr.keyUsage) lines.push('keyUsage: ' + csr.keyUsage.join(', '));
    if (csr.extendedKeyUsage) lines.push('extendedKeyUsage: ' + csr.extendedKeyUsage.join(', '));
    return lines.join('\n');
  }

  // Pasted CSR text is kept with the report; a chosen file's bytes never are, only its name.
  const history = useToolHistory('csr-decoder', {
    restore(entry) {
      generation.current++;
      setBusy(false);
      setIsExample(false);
      setFile(undefined);
      setNotice('');
      clipboard.reset();
      setText(entry.input ?? '');
      setSource(entry.input ? { kind: 'text', value: entry.input } : undefined);
    },
  });
  const reportText = info ? report(info) : '';
  const draft = () => ({
    action: 'decode', input: source?.kind === 'text' ? text : undefined, output: reportText,
    ...(file && source?.kind === 'file' ? { extra: { file: file.name } } : {}),
  });
  useIdleHistory(history, () => reportText && !isExample ? draft() : undefined, [reportText]);

  function subjectLabel(name: string) {
    return labelledFields.has(name) ? t(('csrDecoder.field.' + name) as MessageKey) : undefined;
  }

  return <>
  <Paper className="panel">
    <ToolNote>{t('csrDecoder.note')}</ToolNote>
    <Textarea label={t('csrDecoder.input')} description={t('csrDecoder.inputHint')} value={text}
      maxLength={maxInputLength} spellCheck={false} autoCapitalize="off" autoCorrect="off" disabled={busy}
      classNames={{ input: 'code-input' }} className="compact-editor" placeholder="-----BEGIN CERTIFICATE REQUEST-----"
      {...(file ? {} : field.inputProps)}
      onChange={(event) => {
        const value = event.currentTarget.value;
        setText(value);
        setIsExample(false);
        setFile(undefined);
        setNotice('');
        clipboard.reset();
        setSource({ kind: 'text', value });
      }} />
    <FileDropzone hint={t('common.fileLocal')} label={t('csrDecoder.file')} accept=".csr,.req,.pem,.der,.txt" disabled={busy} file={file}
      onChange={(next) => void chooseFile(next)} onInvalidDrop={() => setNotice(t('common.dropSingleFile'))} />
    {errorText && <ToolError id={field.errorId} live={!notice} message={errorText}
      hint={current?.error ? t('csrDecoder.errorHint') : undefined} />}
    <ToolActions auto autoLabel={t('csrDecoder.auto')} clipboard={clipboard}
      copyValue={reportText} copyLabel={t('csrDecoder.copyReport')} onCopy={() => { if (!isExample) history.commit(draft()); }}
      onClear={clear} clearDisabled={busy || (!text && !file && !notice)}>
      <ExampleButton disabled={busy} onClick={() => void example()} label={busy ? t('common.working') : t('csrDecoder.example')} />
    </ToolActions>
  </Paper>
    {info && <Paper className="panel csr-info" aria-label={t('csrDecoder.results')}>
      {info.signature === 'valid'
        ? <Alert role="status" icon={<ShieldCheck size={18} aria-hidden="true" />}>{t('csrDecoder.signature.valid')}</Alert>
        : info.signature === 'invalid'
          ? <Alert color="red" role="status" icon={<ShieldAlert size={18} aria-hidden="true" />}>{t('csrDecoder.signature.invalid')}</Alert>
          : <Alert color="yellow" role="status" icon={<ShieldQuestion size={18} aria-hidden="true" />}>{t('csrDecoder.signature.unsupported')}</Alert>}
      {info.warnings.map((warning) => <ToolWarning key={warning}>{t(('csrDecoder.warning.' + warning) as MessageKey)}</ToolWarning>)}

      <section>
        <div className="jwt-result-heading">
          <h2>{t('csrDecoder.subject')}</h2>
          <Button type="button" variant="subtle" disabled={!info.subjectText}
            onClick={() => void clipboard.copy(info.subjectText)}>{t('csrDecoder.copySubject')}</Button>
        </div>
        {info.subject.length ? <dl className="jwt-fields">
          {info.subject.map(({ name, value }, index) => <Row key={index} name={name} label={subjectLabel(name)}>{value}</Row>)}
        </dl> : <p className="hint">{t('csrDecoder.emptySubject')}</p>}
      </section>

      <section>
        <div className="jwt-result-heading">
          <h2>{t('csrDecoder.san')} {info.critical.includes('2.5.29.17') &&
            <Badge size="sm" variant="light" color="orange">{t('csrDecoder.critical')}</Badge>}</h2>
          {info.sans.length > 0 && <Button type="button" variant="subtle"
            onClick={() => void clipboard.copy(info.sans.map(({ value }) => value).join('\n'))}>{t('csrDecoder.copySan')}</Button>}
        </div>
        {info.sans.length ? <dl className="jwt-fields">
          {info.sans.map(({ type, value }, index) => <Row key={index} name={type.toUpperCase()}
            label={sanTypes.has(type) ? t(('csrDecoder.sanType.' + type) as MessageKey) : undefined}>{value}</Row>)}
        </dl> : <p className="hint">{t('csrDecoder.noSan')}</p>}
      </section>

      <section>
        <h2>{t('csrDecoder.publicKey')}</h2>
        <dl className="jwt-fields">
          <Row name={t('csrDecoder.keyAlgorithm')}>{info.publicKey.algorithm}</Row>
          {info.publicKey.bits !== undefined && <Row name={t('csrDecoder.keySize')}>{t('csrDecoder.bits', { bits: info.publicKey.bits })}</Row>}
          {info.publicKey.curve && <Row name={t('csrDecoder.curve')}>{info.publicKey.curve}</Row>}
          {info.publicKey.sha256 && <Row name={t('csrDecoder.fingerprint')} label={t('csrDecoder.fingerprintHint')}>{info.publicKey.sha256}</Row>}
        </dl>
      </section>

      <section>
        <h2>{t('csrDecoder.signature')}</h2>
        <dl className="jwt-fields">
          <Row name={t('csrDecoder.signatureAlgorithm')}>{info.signatureAlgorithm}</Row>
        </dl>
      </section>

      {(info.keyUsage || info.extendedKeyUsage || info.basicConstraints || info.otherExtensions.length > 0) && <section>
        <h2>{t('csrDecoder.extensions')}</h2>
        <dl className="jwt-fields">
          {info.keyUsage && <Row name="keyUsage" label={t('csrDecoder.keyUsage')}
            critical={info.critical.includes('2.5.29.15')}>{info.keyUsage.join(', ') || '—'}</Row>}
          {info.extendedKeyUsage && <Row name="extendedKeyUsage" label={t('csrDecoder.extendedKeyUsage')}
            critical={info.critical.includes('2.5.29.37')}>{info.extendedKeyUsage.join(', ')}</Row>}
          {info.basicConstraints && <Row name="basicConstraints" label={t('csrDecoder.basicConstraints')}
            critical={info.critical.includes('2.5.29.19')}>
            {'CA:' + (info.basicConstraints.ca ? 'TRUE' : 'FALSE') +
              (info.basicConstraints.pathLength !== undefined ? ', pathlen:' + info.basicConstraints.pathLength : '')}
          </Row>}
          {info.otherExtensions.map(({ oid, name, critical }) => <Row key={oid} name={name ?? oid} critical={critical}>
            {name ? oid : t('csrDecoder.unknownExtension')}</Row>)}
        </dl>
      </section>}

      {info.attributes.length > 0 && <section>
        <h2>{t('csrDecoder.attributes')}</h2>
        <dl className="jwt-fields">
          {info.attributes.map(({ oid, name, value, hidden }) => <Row key={oid} name={name ?? oid}>
            {hidden ? t('csrDecoder.hiddenValue') : value ?? t('csrDecoder.unknownValue')}</Row>)}
        </dl>
      </section>}
    </Paper>}
  </>;
}
