import { Badge, Button, Paper, Progress, Select, Textarea, TextInput } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import { FileDropzone } from '../../shared/file-dropzone.tsx';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useAutoConvert } from '../../shared/use-auto-convert.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { ValueRows } from '../../shared/value-rows.tsx';
import {
  algorithmIds, algorithms, decodeInput, formatDigest, hashAll, hashFile, HashInputError, matchesExpected,
  type Algorithm, type InputEncoding, type OutputFormat,
} from './hash.ts';

type Digests = Map<Algorithm, Uint8Array>;
type Outcome = { digests: Digests; error?: undefined } | { digests?: undefined; error: HashInputError };
type FileState = { file: File; done: number; digests?: Digests; error?: string };

const sampleText = 'The quick brown fox jumps over the lazy dog';
const encodings = ['text', 'hex', 'base64'] as const;
const formats = ['hex', 'HEX', 'base64'] as const;

function compute(input: string, encoding: InputEncoding, key: Uint8Array | undefined | HashInputError): Outcome {
  if (key instanceof HashInputError) return { error: key };
  try {
    return { digests: hashAll(decodeInput(input, encoding), algorithmIds, key) };
  } catch (failure) {
    if (failure instanceof HashInputError) return { error: failure };
    throw failure;
  }
}

function decodeKey(mode: string, key: string, encoding: InputEncoding) {
  if (mode !== 'hmac') return undefined;
  try {
    return decodeInput(key, encoding, 'key');
  } catch (failure) {
    if (failure instanceof HashInputError) return failure;
    throw failure;
  }
}

export default function HashGenerator() {
  const t = useT();
  const [options, setOption] = useToolOptions(
    { mode: ['hash', 'hmac'], source: ['text', 'file'], encoding: encodings, keyEncoding: encodings, format: formats, auto: ['0', '1'] },
    { mode: 'hash', source: 'text', encoding: 'text', keyEncoding: 'text', format: 'hex', auto: '1' });
  const mode = options.mode;
  const encoding = options.encoding as InputEncoding;
  const keyEncoding = options.keyEncoding as InputEncoding;
  const format = options.format as OutputFormat;
  const sample = useToolInput(encoding === 'text' ? sampleText : '');
  const input = sample.value;
  const [key, setKey] = useState('');
  const [expected, setExpected] = useState('');
  const [fileState, setFileState] = useState<FileState>();
  const [notice, setNotice] = useState('');
  const abort = useRef<AbortController>(undefined);
  const clipboard = useClipboard();
  const decodedKey = decodeKey(mode, key, keyEncoding);
  const conversion = useAutoConvert(input, (value) => compute(value, encoding, decodedKey),
    [encoding, mode, key, keyEncoding], options.auto === '1');

  useEffect(() => () => abort.current?.abort(), []);

  const isFile = options.source === 'file';
  const textError = !isFile ? conversion.result?.error : undefined;
  const keyError = decodedKey instanceof HashInputError ? decodedKey : textError?.field === 'key' ? textError : undefined;
  const inputError = textError?.field === 'input' ? textError : undefined;
  const inputField = useFieldError(Boolean(inputError));
  const keyField = useFieldError(Boolean(keyError));
  const digests = isFile ? fileState?.digests : conversion.result?.digests;
  const busy = isFile && Boolean(fileState && !fileState.digests && !fileState.error);

  // The HMAC key is kept with the result; a file's bytes never are, only its name and digests.
  const history = useToolHistory('hash-generator', {
    restore(entry) {
      abort.current?.abort();
      setFileState(undefined);
      setNotice('');
      restoreOptions(entry, setOption, ['mode', 'source', 'encoding', 'keyEncoding', 'format', 'auto'] as const);
      if (entry.options?.auto) conversion.setAuto(entry.options.auto === '1');
      setKey(entry.extra?.key ?? '');
      setExpected('');
      sample.set(entry.input ?? '');
      resetOutput();
    },
  });
  const historyOptions = () => ({ mode, source: options.source, encoding, keyEncoding, format, auto: options.auto });
  const draft = (text: string) => ({
    action: mode, input: isFile ? undefined : input, output: text,
    extra: { ...(mode === 'hmac' && key ? { key } : {}), ...(isFile && fileState ? { file: fileState.file.name } : {}) },
    options: historyOptions(),
  });

  function errorMessage(error: HashInputError) {
    return t(('hash.error.' + error.code) as MessageKey, { field: error.field === 'key' ? t('hash.key') : t('common.input') });
  }

  async function runFile(file: File | undefined, keyBytes = decodedKey) {
    abort.current?.abort();
    clipboard.reset();
    setNotice('');
    if (!file) { setFileState(undefined); return; }
    if (keyBytes instanceof HashInputError) { setFileState({ file, done: 0, error: errorMessage(keyBytes) }); return; }
    const controller = new AbortController();
    abort.current = controller;
    setFileState({ file, done: 0 });
    try {
      const result = await hashFile(file, algorithmIds, keyBytes, (done) => {
        if (!controller.signal.aborted) setFileState({ file, done });
      }, controller.signal);
      if (controller.signal.aborted) return;
      setFileState({ file, done: file.size, digests: result });
      history.commit({
        action: mode, output: reportFor(result),
        extra: { file: file.name, ...(mode === 'hmac' && key ? { key } : {}) }, options: historyOptions(),
      });
    } catch (failure) {
      if (controller.signal.aborted) return;
      setFileState({ file, done: 0, error: failure instanceof Error && failure.name === 'NotReadableError'
        ? t('hash.fileUnreadable') : t('hash.failed') });
    }
  }

  function cancelFile() {
    abort.current?.abort();
    setFileState(undefined);
  }

  function resetOutput() { conversion.reset(); clipboard.reset(); }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (isFile) { void runFile(fileState?.file); return; }
    if (conversion.auto) return;
    clipboard.reset();
    const outcome = conversion.run();
    if (outcome?.digests) history.commit(draft(reportFor(outcome.digests)));
  }

  const match = digests && expected.trim()
    ? algorithmIds.find((id) => matchesExpected(expected, digests.get(id)!))
    : undefined;
  const rows = algorithmIds.map((id) => {
    const bytes = digests?.get(id);
    const label = (mode === 'hmac' ? 'HMAC-' : '') + algorithms[id].label;
    return {
      id,
      label,
      value: bytes ? formatDigest(bytes, format) : '',
      highlight: id === match,
      badge: id === match
        ? <Badge size="sm" color="green" variant="light">{t('hash.match')}</Badge>
        : algorithms[id].legacy ? <Badge size="sm" color="gray" variant="light">{t('hash.legacy')}</Badge> : undefined,
    };
  });
  function reportFor(result: Digests) {
    return algorithmIds.map((id) => (mode === 'hmac' ? 'HMAC-' : '') + algorithms[id].label + ': ' + formatDigest(result.get(id)!, format)).join('\n');
  }
  const report = digests ? reportFor(digests) : '';
  useIdleHistory(history, () => !isFile && conversion.auto && report && !sample.isExample ? draft(report) : undefined, [report]);
  const keep = () => { if (report && (isFile || !sample.isExample)) history.commit(draft(report)); };
  const trailingNewline = !isFile && encoding === 'text' && /\r?\n$/.test(input);

  return <Paper component="form" className="panel" onSubmit={submit} autoComplete="off">
    <ToolNote>{t('hash.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('hash.modeLabel')}>
      {(['hash', 'hmac'] as const).map((next) => <Button key={next} type="button"
        variant={next === mode ? 'filled' : 'subtle'} aria-pressed={next === mode}
        onClick={() => { setOption('mode', next); resetOutput(); if (isFile) cancelFile(); }}>
        {t(('hash.mode.' + next) as MessageKey)}
      </Button>)}
    </div>
    <div className="tool-options">
      <Select label={t('hash.source')} value={options.source}
        data={[{ value: 'text', label: t('hash.source.text') }, { value: 'file', label: t('hash.source.file') }]}
        onChange={(value) => {
          if (value !== 'text' && value !== 'file') return;
          setOption('source', value);
          cancelFile();
          resetOutput();
        }} />
      {!isFile && <Select label={t('hash.encoding')} value={encoding}
        data={encodings.map((value) => ({ value, label: t(('hash.encoding.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) { setOption('encoding', value); resetOutput(); } }} />}
      <Select label={t('hash.format')} value={format}
        data={formats.map((value) => ({ value, label: t(('hash.format.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) setOption('format', value); }} />
    </div>
    {mode === 'hmac' && <div className="tool-options">
      <TextInput label={t('hash.key')} description={t('hash.keyHint')} value={key} maxLength={10_000}
        spellCheck={false} autoCapitalize="off" autoCorrect="off" {...keyField.inputProps}
        onChange={(event) => { setKey(event.currentTarget.value); resetOutput(); if (isFile) setFileState(undefined); }} />
      <Select label={t('hash.keyEncoding')} value={keyEncoding}
        data={encodings.map((value) => ({ value, label: t(('hash.encoding.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) { setOption('keyEncoding', value); resetOutput(); } }} />
    </div>}
    {keyError && <ToolError id={keyField.errorId} live message={errorMessage(keyError)} />}
    {isFile
      ? <>
        <FileDropzone hint={t('common.fileLocal')} label={t('hash.file')} file={fileState?.file} disabled={busy}
          onChange={(next) => void runFile(next ?? undefined)} onInvalidDrop={() => setNotice(t('common.dropSingleFile'))} />
        {busy && fileState && <Progress value={fileState.file.size ? fileState.done / fileState.file.size * 100 : 100}
          aria-label={t('hash.progress')} />}
        {fileState?.error && <ToolError message={fileState.error} />}
        {notice && <ToolError message={notice} />}
      </>
      : <>
        <div className="tool-toolbar">
          <AutoConvertToggle checked={conversion.auto}
            onChange={(next) => { setOption('auto', next ? '1' : '0'); conversion.setAuto(next); clipboard.reset(); }} />
        </div>
        <Textarea label={t('common.input')} value={input} {...sample.fieldProps(resetOutput)} maxLength={2_000_000} spellCheck={false}
          autoCapitalize="off" autoCorrect="off" className="compact-editor" classNames={{ input: 'code-input' }}
          placeholder={t(('hash.placeholder.' + encoding) as MessageKey)} {...inputField.inputProps}
          onChange={(event) => { sample.set(event.currentTarget.value); resetOutput(); }} />
        {inputError && <ToolError id={inputField.errorId} live={conversion.auto} message={errorMessage(inputError)} />}
        {conversion.emptyPrompt && <p className="hint" role="status">{t('common.emptyInput')}</p>}
      </>}
    <TextInput label={t('hash.expected')} description={t('hash.expectedHint')} value={expected} maxLength={200}
      spellCheck={false} autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input' }}
      onChange={(event) => setExpected(event.currentTarget.value)} />
    {digests && trailingNewline && <ToolWarning>{t('hash.trailingNewline')}</ToolWarning>}
    {digests && expected.trim() && <p className="hint" role="status">
      {match ? t('hash.matchFound', { algorithm: rows.find(({ id }) => id === match)!.label }) : t('hash.noMatch')}
    </p>}
    <ValueRows rows={rows} label={t('hash.results')} clipboard={clipboard} onCopy={keep} />
    <ToolActions auto={!isFile && conversion.auto}
      primary={{ label: mode === 'hmac' ? t('hash.action.hmac') : t('hash.action.hash'), busy, disabled: isFile && !fileState?.file }}
      copyValue={report} copyLabel={t('hash.copyAll')} clipboard={clipboard} onCopy={keep}
      onClear={() => { sample.clear(); setExpected(''); cancelFile(); resetOutput(); setNotice(''); }}
      clearDisabled={!input && !expected && !fileState && !notice}>
      {busy && <Button type="button" variant="default" onClick={cancelFile}>{t('hash.cancel')}</Button>}
      {!isFile && encoding === 'text' && <ExampleButton onClick={() => { sample.loadExample(); resetOutput(); }} />}
    </ToolActions>
  </Paper>;
}
