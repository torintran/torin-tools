import { Alert, Badge, Button, Paper, Textarea } from '@mantine/core';
import { Link2, Link2Off, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useDeferredValue, useEffect, useState, type ReactNode } from 'react';
import { useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { FileDropzone } from '../../shared/file-dropzone.tsx';
import { ExampleButton } from '../../shared/example-button.tsx';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { CertInputError, inspectCertificates, maxInputLength, type CertInfo } from './inspect.ts';

type Source = { kind: 'text'; value: string } | { kind: 'file'; value: Uint8Array };
type Result = { source: Source; certs?: CertInfo[]; error?: string; errorCode?: string };

const sanTypes = new Set(['dns', 'ip', 'email', 'url', 'upn', 'dn', 'guid', 'id']);

function Row({ name, label, children, critical }: { name: string; label?: string; children: ReactNode; critical?: boolean }) {
  const t = useT();
  return <div>
    <dt><code>{name}</code>{label && <span>{label}</span>}
      {critical && <Badge size="sm" variant="light" color="orange">{t('csrDecoder.critical')}</Badge>}</dt>
    <dd>{children}</dd>
  </div>;
}

function Certificate({ cert, index, total }: { cert: CertInfo; index: number; total: number }) {
  const t = useT();
  const { locale } = useLocale();
  const clipboard = useClipboard();
  const date = (value: Date) => value.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
  const cn = cert.subject.find(({ name }) => name === 'CN')?.value ?? cert.subjectText;
  const role = cert.basicConstraints?.ca ? (cert.selfIssued ? 'root' : 'ca') : 'leaf';

  return <Paper className="panel csr-info" aria-label={t('cert.certificate', { index: index + 1, total })}>
    <div className="jwt-result-heading">
      <h2>{total > 1 && <span className="hint">{t('cert.position', { index: index + 1, total })} · </span>}{cn}
        {' '}<Badge size="sm" variant="light">{t(('cert.role.' + role) as MessageKey)}</Badge></h2>
      <Button type="button" variant="subtle" onClick={() => void clipboard.copy(cert.pem)}>{t('cert.copyPem')}</Button>
    </div>
    <span className="hint" role="status">{clipboard.status}</span>
    {cert.status === 'valid'
      ? <Alert role="status" icon={<ShieldCheck size={18} aria-hidden="true" />}>
        {t('cert.status.valid', { days: cert.daysLeft, date: date(cert.notAfter) })}</Alert>
      : <Alert color="red" role="status" icon={<ShieldAlert size={18} aria-hidden="true" />}>
        {t(('cert.status.' + cert.status) as MessageKey, { date: date(cert.status === 'expired' ? cert.notAfter : cert.notBefore) })}</Alert>}
    {cert.signedBy && <Alert role="status" color={cert.signedBy === 'valid' ? undefined : cert.signedBy === 'unsupported' ? 'yellow' : 'red'}
      icon={cert.signedBy === 'valid' ? <Link2 size={18} aria-hidden="true" /> : <Link2Off size={18} aria-hidden="true" />}>
      {t(((cert.selfIssued && index === total - 1 ? 'cert.self.' : 'cert.link.') + cert.signedBy) as MessageKey)}
    </Alert>}
    {cert.warnings.filter((warning) => warning !== 'expired' && warning !== 'notYetValid').map((warning) =>
      <ToolWarning key={warning}>{t(('cert.warning.' + warning) as MessageKey, { days: cert.daysLeft })}</ToolWarning>)}

    <section>
      <h3>{t('cert.subject')}</h3>
      <dl className="jwt-fields">
        {cert.subject.map(({ name, value }, i) => <Row key={i} name={name}>{value}</Row>)}
        <Row name={t('cert.issuer')}>{cert.issuerText}</Row>
        <Row name={t('cert.serial')}>{cert.serial}</Row>
        <Row name={t('cert.version')}>{'v' + cert.version}</Row>
        <Row name={t('cert.notBefore')}>{date(cert.notBefore)}</Row>
        <Row name={t('cert.notAfter')}>{date(cert.notAfter)}</Row>
      </dl>
    </section>

    {cert.sans.length > 0 && <section>
      <h3>{t('csrDecoder.san')}</h3>
      <dl className="jwt-fields">
        {cert.sans.map(({ type, value }, i) => <Row key={i} name={type.toUpperCase()}
          label={sanTypes.has(type) ? t(('csrDecoder.sanType.' + type) as MessageKey) : undefined}>{value}</Row>)}
      </dl>
    </section>}

    <section>
      <h3>{t('cert.keyAndSignature')}</h3>
      <dl className="jwt-fields">
        <Row name={t('cert.keyAlgorithm')}>{cert.publicKey.algorithm}</Row>
        {cert.publicKey.bits !== undefined && <Row name={t('csrDecoder.keySize')}>{t('csrDecoder.bits', { bits: cert.publicKey.bits })}</Row>}
        {cert.publicKey.curve && <Row name={t('csrDecoder.curve')}>{cert.publicKey.curve}</Row>}
        <Row name={t('cert.signatureAlgorithm')}>{cert.signatureAlgorithm}</Row>
        <Row name="SHA-256" label={t('cert.fingerprint')}><code className="break-all">{cert.fingerprints.sha256}</code></Row>
        <Row name="SHA-1" label={t('cert.fingerprint')}><code className="break-all">{cert.fingerprints.sha1}</code></Row>
      </dl>
    </section>

    <section>
      <h3>{t('cert.extensions')}</h3>
      <dl className="jwt-fields">
        {cert.basicConstraints && <Row name="basicConstraints" label={t('csrDecoder.basicConstraints')}
          critical={cert.critical.includes('2.5.29.19')}>
          {'CA:' + (cert.basicConstraints.ca ? 'TRUE' : 'FALSE') +
            (cert.basicConstraints.pathLength !== undefined ? ', pathlen:' + cert.basicConstraints.pathLength : '')}
        </Row>}
        {cert.keyUsage && <Row name="keyUsage" label={t('csrDecoder.keyUsage')}
          critical={cert.critical.includes('2.5.29.15')}>{cert.keyUsage.join(', ') || '—'}</Row>}
        {cert.extendedKeyUsage && <Row name="extendedKeyUsage" label={t('csrDecoder.extendedKeyUsage')}
          critical={cert.critical.includes('2.5.29.37')}>{cert.extendedKeyUsage.join(', ')}</Row>}
        {cert.subjectKeyId && <Row name="subjectKeyIdentifier"><code className="break-all">{cert.subjectKeyId}</code></Row>}
        {cert.authorityKeyId && <Row name="authorityKeyIdentifier"><code className="break-all">{cert.authorityKeyId}</code></Row>}
        {cert.ocsp.length > 0 && <Row name="OCSP" label={t('cert.notFetched')}>{cert.ocsp.join(', ')}</Row>}
        {cert.caIssuers.length > 0 && <Row name="caIssuers" label={t('cert.notFetched')}>{cert.caIssuers.join(', ')}</Row>}
        {cert.crl.length > 0 && <Row name="cRLDistributionPoints" label={t('cert.notFetched')}>{cert.crl.join(', ')}</Row>}
        {cert.policies.length > 0 && <Row name="certificatePolicies">{cert.policies.join(', ')}</Row>}
        {cert.otherExtensions.map(({ oid, name, critical }) => <Row key={oid} name={name ?? oid} critical={critical}>
          {name ? oid : t('csrDecoder.unknownExtension')}</Row>)}
        {!cert.basicConstraints && !cert.keyUsage && !cert.extendedKeyUsage && !cert.subjectKeyId && !cert.authorityKeyId &&
          !cert.ocsp.length && !cert.crl.length && !cert.policies.length && !cert.otherExtensions.length &&
          <Row name="—">{t('cert.noExtensions')}</Row>}
      </dl>
    </section>
  </Paper>;
}

export default function CertificateDecoder() {
  const t = useT();
  const [text, setText] = useState('');
  const [file, setFile] = useState<File>();
  const [source, setSource] = useState<Source>({ kind: 'text', value: '' });
  const [result, setResult] = useState<Result>();
  const [notice, setNotice] = useState('');
  const clipboard = useClipboard();
  const deferred = useDeferredValue(source);
  /** The example certificate is not kept in history. */
  const [isExample, setIsExample] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (deferred.kind === 'text' && !deferred.value.trim()) { setResult(undefined); return; }
    inspectCertificates(deferred.value).then((certs) => {
      if (cancelled) return;
      setResult({ source: deferred, certs });
    }, (failure) => {
      if (cancelled) return;
      const code = failure instanceof CertInputError ? failure.code : 'invalid';
      const index = failure instanceof CertInputError ? failure.index : undefined;
      setResult({ source: deferred, errorCode: code, error: t(('cert.error.' + code) as MessageKey, {
        label: failure instanceof CertInputError ? failure.label ?? '' : '',
        index: index === undefined ? 1 : index + 1,
      }) });
    });
    return () => { cancelled = true; };
  }, [deferred]); // eslint-disable-line react-hooks/exhaustive-deps

  async function chooseFile(next: File | null) {
    clipboard.reset();
    setNotice('');
    if (!next) { setFile(undefined); setSource({ kind: 'text', value: text }); return; }
    if (next.size > maxInputLength) { setFile(next); setNotice(t('cert.error.tooLarge')); return; }
    try {
      const bytes = new Uint8Array(await next.arrayBuffer());
      setFile(next);
      setText('');
      setIsExample(false);
      setSource({ kind: 'file', value: bytes });
    } catch {
      setNotice(t('cert.fileUnreadable'));
    }
  }

  async function loadExample() {
    const { sampleCertificate } = await import('./sample.ts');
    setText(sampleCertificate);
    setIsExample(true);
    setFile(undefined);
    setNotice('');
    clipboard.reset();
    setSource({ kind: 'text', value: sampleCertificate });
  }

  function clear() {
    setIsExample(false);
    setText('');
    setFile(undefined);
    setNotice('');
    clipboard.reset();
    setSource({ kind: 'text', value: '' });
  }

  const current = result && result.source === source ? result : undefined;
  const certs = current?.certs;
  const errorText = notice || current?.error;
  const field = useFieldError(Boolean(current?.error));

  function report(list: CertInfo[]) {
    return list.map((cert, index) => [
      (list.length > 1 ? '#' + (index + 1) + ' ' : '') + t('cert.subject') + ': ' + cert.subjectText,
      t('cert.issuer') + ': ' + cert.issuerText,
      t('cert.serial') + ': ' + cert.serial,
      t('cert.notBefore') + ': ' + cert.notBefore.toISOString(),
      t('cert.notAfter') + ': ' + cert.notAfter.toISOString(),
      cert.sans.length ? t('csrDecoder.san') + ': ' + cert.sans.map(({ type, value }) => type.toUpperCase() + ':' + value).join(', ') : '',
      t('csrDecoder.keyAlgorithm') + ': ' + [cert.publicKey.algorithm, cert.publicKey.bits, cert.publicKey.curve].filter(Boolean).join(' '),
      t('csrDecoder.signatureAlgorithm') + ': ' + cert.signatureAlgorithm,
      'SHA-256: ' + cert.fingerprints.sha256,
    ].filter(Boolean).join('\n')).join('\n\n');
  }

  // Pasted PEM text is kept with the report; a chosen file's bytes never are, only its name.
  const history = useToolHistory('certificate-decoder', {
    restore(entry) {
      setText(entry.input ?? '');
      setIsExample(false);
      setFile(undefined);
      setNotice('');
      clipboard.reset();
      setSource({ kind: 'text', value: entry.input ?? '' });
    },
  });
  const reportText = certs ? report(certs) : '';
  const draft = () => ({
    action: 'decode', input: source.kind === 'text' ? text : undefined, output: reportText,
    ...(file && source.kind === 'file' ? { extra: { file: file.name } } : {}),
  });
  useIdleHistory(history, () => reportText && !isExample ? draft() : undefined, [reportText]);

  return <>
    <Paper className="panel">
      <ToolNote>{t('cert.note')}</ToolNote>
      <Textarea label={t('cert.input')} description={t('cert.inputHint')} value={text}
        maxLength={maxInputLength} spellCheck={false} autoCapitalize="off" autoCorrect="off"
        classNames={{ input: 'code-input' }} className="compact-editor" placeholder="-----BEGIN CERTIFICATE-----"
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
      <FileDropzone hint={t('common.fileLocal')} label={t('cert.file')} accept=".pem,.crt,.cer,.der,.cert,.txt" disabled={false} file={file}
        onChange={(next) => void chooseFile(next)} onInvalidDrop={() => setNotice(t('common.dropSingleFile'))} />
      {errorText && <ToolError id={field.errorId} live={!notice} message={errorText}
        hint={current?.errorCode === 'invalid' ? t('cert.errorHint') : undefined} />}
      {certs && certs.length > 1 && <p className="hint" role="status">{t('cert.chainCount', { count: certs.length })}</p>}
      <ToolActions auto autoLabel={t('cert.auto')} clipboard={clipboard}
        copyValue={reportText} copyLabel={t('csrDecoder.copyReport')} onCopy={() => { if (!isExample) history.commit(draft()); }}
        onClear={clear} clearDisabled={!text && !file && !notice}>
        <ExampleButton onClick={() => void loadExample()} />
      </ToolActions>
    </Paper>
    {certs?.map((cert, index) => <Certificate key={index + cert.fingerprints.sha256} cert={cert} index={index} total={certs.length} />)}
  </>;
}
