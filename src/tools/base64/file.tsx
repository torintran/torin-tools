import { Button, Paper } from '@mantine/core';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { useEffect, useRef, useState } from 'react';
import type { ToolViewProps } from '../../app/tool.ts';
import { useT } from '../../i18n/context.tsx';
import { TextResultPreview } from '../../shared/text-result-preview.tsx';
import { FileDropInput } from '../../shared/file-drop-input.tsx';
import { Base64Options, defaultBase64Options } from './options.tsx';
import { MAX_BASE64_FILE_BYTES, type FileOptions } from './convert.ts';
import type { FileWorkerResult } from './file-worker.ts';
import FileWorker from './file-worker.ts?worker';

export function Base64File({ recordActivity }: ToolViewProps) {
  const t = useT();
  const [options, setOptions] = useState<FileOptions>(defaultBase64Options);
  const [file, setFile] = useState<File>();
  const [download, setDownload] = useState<{ url: string; name: string; preview?: string }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const worker = useRef<Worker | undefined>(undefined);

  useEffect(() => () => {
    worker.current?.terminate();
    worker.current = undefined;
  }, []);
  useEffect(() => () => {
    if (download) URL.revokeObjectURL(download.url);
  }, [download]);

  function resetResult() { setDownload(undefined); setError(''); }
  function selectFile(next: File | null) {
    if (worker.current) return;
    setFile(next ?? undefined);
    resetResult();
  }

  function cancel() {
    worker.current?.terminate();
    worker.current = undefined;
    setBusy(false);
  }

  function start(event: React.FormEvent) {
    event.preventDefault();
    if (!file || worker.current) return;
    resetResult();
    if (file.size > MAX_BASE64_FILE_BYTES) {
      setError(t('base64.fileTooLarge'));
      return;
    }

    let current: Worker;
    try { current = new FileWorker(); }
    catch { setError(t('base64.workerStart')); return; }
    worker.current = current;
    setBusy(true);
    current.onmessage = ({ data }: MessageEvent<FileWorkerResult>) => {
      if (worker.current !== current) return;
      cancel();
      if ('error' in data) {
        setError(data.error ?? t('base64.workerFail'));
        return;
      }
      const name = options.mode === 'encode' ? file.name + '.base64'
        : file.name.replace(/\.(?:base64|b64|txt)$/i, '') + '.bin';
      setDownload({ url: URL.createObjectURL(data.result), name, preview: data.preview });
      recordActivity(options.mode === 'encode' ? 'encode-file' : 'decode-file');
    };
    current.onerror = () => {
      if (worker.current !== current) return;
      cancel();
      setError(t('base64.workerStop'));
    };
    current.postMessage({ file, options });
  }

  const downloadButton = download && <Button component="a" href={download.url} download={download.name}>{t('base64.download')}</Button>;

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={start}>
    <Base64Options disabled={busy} value={options} change={(next) => { setOptions(next); resetResult(); }} />
    <FileDropInput label={t('base64.fileLabel')} file={file} disabled={busy} onChange={selectFile}
      onInvalidDrop={() => setError(t('common.dropSingleFile'))} />
    <p className="hint">{t('base64.fileHint')}</p>
    {error && <ToolError message={error} />}
    {busy && <p className="hint" role="status">{t('base64.fileBusy')}</p>}
    <ToolActions primary={{ label: options.mode === 'encode' ? t('base64.encodeFile') : t('base64.decodeFile'), disabled: !file || busy }}
      onClear={busy ? undefined : () => selectFile(null)} clearDisabled={!file}>
      {busy && <Button type="button" onClick={cancel}>{t('common.cancel')}</Button>}
      {download?.preview === undefined && downloadButton}
    </ToolActions>
    {download?.preview !== undefined && <div className="file-result">
      <TextResultPreview key={download.url} label={t('base64.filePreview')} value={download.preview} copyLabel={t('base64.copyOutput')}>
        {downloadButton}
      </TextResultPreview>
    </div>}
  </Paper>;
}
