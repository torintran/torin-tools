import { Button, Paper, Select, TextInput } from '@mantine/core';
import { ChevronLeft, ChevronRight, Maximize } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useT } from '../../i18n/context.tsx';
import { FileDropzone } from '../../shared/file-dropzone.tsx';
import { drawPage, readPdf } from '../../shared/pdf/render.ts';
import { InputError, pick } from '../../shared/quick-tool/types.ts';
import { ToolError } from '../../shared/tool-feedback.tsx';

/** One page at a time, with arrow keys and a full-screen view for presenting. */
export default function PdfViewer() {
  const t = useT();
  const { locale } = useLocale();
  const [file, setFile] = useState<File>();
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState('fit');
  const [full, setFull] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    setCount(0); setPage(1); setError('');
    if (file) readPdf(file).then(({ numPages }) => { if (!gone) setCount(numPages); }, (problem) => { if (!gone) setError(problem instanceof InputError ? pick(problem.text, locale) : String(problem)); });
    return () => { gone = true; };
  }, [file]);
  useEffect(() => {
    if (!file || !count) return;
    let gone = false;
    // Drawn at twice the size so it stays sharp on dense screens.
    void drawPage(file, page - 1, (zoom === 'fit' ? full ? 2 : 1.4 : Number(zoom)) * 2).then(({ canvas, width }) => {
      if (gone) return;
      canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', t('files.page', { page }));
      if (zoom !== 'fit' && !full) canvas.style.width = width / 2 + 'px'; else canvas.className = 'is-fit';
      stage.current?.replaceChildren(canvas);
    }).catch(() => {});
    return () => { gone = true; };
  }, [file, count, page, zoom, full]);
  useEffect(() => { const change = () => setFull(document.fullscreenElement === stage.current); document.addEventListener('fullscreenchange', change); return () => document.removeEventListener('fullscreenchange', change); }, []);
  const go = (to: number) => setPage(Math.min(count, Math.max(1, to)));
  return <Paper className="panel">
    <FileDropzone label={t('files.file')} accept=".pdf,application/pdf" file={file} onChange={(next) => { setNotice(''); setFile(next ?? undefined); }} onInvalidDrop={() => setNotice(t('common.dropSingleFile'))} />
    {notice && <ToolError live message={notice} />}
    {error && <ToolError live message={error} />}
    {count > 0 && <>
      <div className="viewer-bar">
        <Button type="button" variant="default" disabled={page === 1} aria-label={t('viewer.previous')} onClick={() => go(page - 1)}><ChevronLeft size={18} aria-hidden="true" /></Button>
        <TextInput aria-label={t('viewer.page')} type="number" min={1} max={count} value={page} onChange={(event) => { if (event.currentTarget.value) go(Math.floor(Number(event.currentTarget.value))); }} /><span>/ {count}</span>
        <Button type="button" variant="default" disabled={page === count} aria-label={t('viewer.next')} onClick={() => go(page + 1)}><ChevronRight size={18} aria-hidden="true" /></Button>
        <Select aria-label={t('viewer.zoom')} value={zoom} data={[{ value: 'fit', label: t('viewer.fit') }, ...['0.75', '1', '1.5', '2', '3'].map((value) => ({ value, label: Number(value) * 100 + '%' }))]} onChange={(value) => { if (value) setZoom(value); }} />
        {document.fullscreenEnabled && <Button type="button" leftSection={<Maximize size={16} aria-hidden="true" />} onClick={() => { void stage.current!.requestFullscreen(); }}>{t('viewer.present')}</Button>}
      </div>
      <div ref={stage} className="viewer-stage" tabIndex={0} role="group" aria-label={t('viewer.hint')} onClick={() => { if (full) go(page + 1); }}
        onKeyDown={(event) => { const step = { ArrowRight: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, PageUp: -1 }[event.key]; if (step) { event.preventDefault(); go(page + step); } if (event.key === 'Home') go(1); if (event.key === 'End') go(count); }} />
      <p className="hint">{t('viewer.hint')}</p>
    </>}
  </Paper>;
}
