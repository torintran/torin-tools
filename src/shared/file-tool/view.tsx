import '@mantine/core/styles/Progress.css';
import { ActionIcon, Button, Checkbox, Paper, Progress, Select, Table, Textarea } from '@mantine/core';
import { ArrowDown, ArrowUp, Download, Play, Upload, X } from 'lucide-react';
import { lazy, Suspense, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatBytes } from '../../app/history/format.ts';
import { useToolHistory } from '../../app/history/react.ts';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { EntryId } from '../../i18n/messages/entries.ts';
import { outputRows } from '../autosize.ts';
import { download } from '../download.ts';
import { entryNameKey } from '../quick-tool/define.ts';
import { FieldControl } from '../quick-tool/field-control.tsx';
import { FileButton } from '../quick-tool/previews.tsx';
import { createContext, initialValues, InputError, isComplete, type L } from '../quick-tool/types.ts';
import { ToolActions } from '../tool-actions.tsx';
import { ToolError } from '../tool-feedback.tsx';
import { useClipboard } from '../use-clipboard.ts';
import { ValueRows } from '../value-rows.tsx';
import { uniqueNames } from './names.ts';
import { RegionPicker } from './region-picker.tsx';
import { SourcePlayer } from './source-player.tsx';
import { droppedFolder } from './folder.ts';
import { Superseded, type FileMode, type FileOutput, type OutputFile, type Region } from './types.ts';

const PagePicker = lazy(() => import('../pdf/page-picker.tsx'));
const noRegions: readonly Region[] = [];
/** Whether a file fits an `accept` list, for dropped files the picker never filtered. */
export function fits(file: File, accept?: string) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  return accept.split(',').map((part) => part.trim().toLowerCase()).some((part) => part.startsWith('.') ? name.endsWith(part) : part.endsWith('/*') ? file.type.startsWith(part.slice(0, -1)) : file.type === part);
}
async function downloadAll(files: readonly OutputFile[]) {
  const { zip } = await import('fflate');
  const names = uniqueNames(files.map(({ name }) => name));
  const entries = Object.fromEntries(await Promise.all(files.map(async ({ blob }, index) => [names[index], new Uint8Array(await blob.arrayBuffer())] as const)));
  // The files are already compressed, so they are only stored.
  const bytes = await new Promise<Uint8Array>((resolve, reject) => { zip(entries, { level: 0 }, (error, data) => { if (error) reject(error); else resolve(data); }); });
  download(new Blob([bytes as BlobPart], { type: 'application/zip' }), 'torin-tools.zip');
}

function Preview({ file, single }: { file: OutputFile; single: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file.blob]);
  const kind = file.blob.type.split('/')[0];
  const saving = file.before ? Math.round((1 - file.blob.size / file.before) * 100) : undefined;
  return <li className="file-result">
    {url && kind === 'image' && <div className="file-result-picture"><img src={url} alt={file.name} /></div>}
    {url && kind === 'audio' && <audio controls src={url} aria-label={file.name} />}
    {url && kind === 'video' && <video controls src={url} aria-label={file.name} />}
    <div className="file-result-text"><strong title={file.name}>{file.name}</strong>
      <span>{[file.detail, formatBytes(file.blob.size, locale), saving !== undefined && (saving > 0 ? `−${saving}%` : saving ? `+${-saving}%` : '0%')].filter(Boolean).join(' · ')}</span></div>
    {!single && <Button type="button" variant="default" size="sm" leftSection={<Download size={16} aria-hidden="true" />} aria-label={t('files.downloadOne', { name: file.name })} onClick={() => download(file.blob, file.name)}>{t('quick.download')}</Button>}
  </li>;
}

/** The page of every file tool. Files stay chosen when moving to another mode that accepts them. */
export function FileTool({ toolId, modes }: { toolId: string; modes: readonly FileMode[] }) {
  const t = useT();
  const { locale } = useLocale();
  const context = useMemo(() => createContext(locale), [locale]);
  const preset = useContext(ToolPresetContext).mode;
  const mode = modes.find(({ id }) => id === (preset ?? toolId)) ?? modes[0];
  const max = mode.max ?? 1, min = mode.min ?? 1;
  const [chosen, setFiles] = useState<readonly File[]>([]);
  const files = useMemo(() => chosen.filter((file) => fits(file, mode.accept)).slice(0, max), [chosen, mode, max]);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [drawn, setDrawn] = useState<{ file?: File; regions: readonly Region[] }>({ regions: noRegions });
  const regions = drawn.file === files[0] ? drawn.regions : noRegions;
  const [state, setState] = useState<{ mode?: string; output?: FileOutput; error?: L; busy?: boolean; share?: number }>({});
  const [refused, setRefused] = useState<L>();
  const [dragging, setDragging] = useState(false);
  const run = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const clipboard = useClipboard();
  const values = useMemo(() => ({ ...initialValues(mode), ...Object.fromEntries(mode.fields.flatMap((field) => typed[field.id] === undefined || (field.options && !field.options.some(([value]) => value === typed[field.id])) ? [] : [[field.id, typed[field.id]]])) }) as Record<string, string>, [mode, typed]);
  const history = useToolHistory(toolId, { restore(entry) { setTyped({ ...entry.extra }); if (modes.some((item) => item.id === entry.action)) replaceRoute({ page: entry.action!, query: '' }); } });
  const keep = () => history.commit({ action: mode.id, input: mode.folder ? [...new Set(files.map((file) => (file.webkitRelativePath || file.name).split('/')[0]))].join('\n') : files.map(({ name }) => name).join('\n'), output: state.output?.text ?? state.output?.files?.map(({ name }) => name).join('\n') ?? '', extra: Object.fromEntries(mode.fields.filter(({ kind }) => kind !== 'password' && kind !== 'drawing').map((field) => [field.id, values[field.id]])) });

  async function start() {
    const turn = ++run.current, live = () => turn === run.current;
    let ready: boolean;
    try { ready = files.length >= min && isComplete(mode.fields, values); } catch (error) { setState({ mode: mode.id, error: (error as InputError).text }); return; }
    if (!ready) { setState({}); return; }
    setState((current) => ({ mode: mode.id, output: current.mode === mode.id && !mode.action ? current.output : undefined, busy: true }));
    try {
      const output = await mode.run(files, values, { ...context, regions, check() { if (!live()) throw new Superseded(); }, progress(share) { if (live()) setState((current) => ({ ...current, share })); } });
      if (live()) setState({ mode: mode.id, output });
    } catch (error) {
      if (!live() || error instanceof Superseded) return;
      setState({ mode: mode.id, error: error instanceof InputError ? error.text : ['This file could not be processed. It may be damaged or of a kind this browser cannot read.', 'Không xử lý được tệp này. Tệp có thể bị hỏng hoặc trình duyệt không đọc được loại này.'] });
    }
  }
  useEffect(() => {
    clipboard.reset();
    if (mode.action) { run.current++; setState({}); return; }
    const timer = setTimeout(() => { void start(); }, 200);
    return () => { clearTimeout(timer); run.current++; };
  }, [mode, files, values, regions, context]);
  useEffect(() => () => { run.current++; }, []);

  function add(list: readonly File[]) {
    if (mode.folder) { setRefused(list.length > max ? [`Only the first ${max} files are read.`, `Chỉ đọc ${max} tệp đầu tiên.`] : undefined); if (list.length) setFiles(list.slice(0, max)); return; }
    const good = list.filter((file) => fits(file, mode.accept));
    const room = max === 1 ? 1 : max - files.length;
    setRefused(good.length < list.length ? ['Some files are not of a kind this tool reads.', 'Một số tệp không thuộc loại công cụ này đọc được.'] : good.length > room && max > 1 ? [`This tool takes up to ${max} files at a time.`, `Công cụ này nhận tối đa ${max} tệp mỗi lần.`] : undefined);
    if (good.length) setFiles(max === 1 ? good.slice(0, 1) : [...files, ...good].slice(0, max));
  }
  const adding = useRef(add);
  adding.current = add;
  useEffect(() => {
    // Screenshots are often on the clipboard, not in a file.
    const paste = (event: ClipboardEvent) => { const pasted = [...event.clipboardData?.files ?? []]; if (pasted.length) { event.preventDefault(); adding.current(pasted); } };
    addEventListener('paste', paste);
    return () => removeEventListener('paste', paste);
  }, []);
  const move = (index: number, by: number) => { const next = [...files]; [next[index], next[index + by]] = [next[index + by], next[index]]; setFiles(next); };
  const pageValue = mode.pageField && values[mode.pageField], shownPage = pageValue ? Number(pageValue) : undefined;
  const [picture, setPicture] = useState<File>();
  useEffect(() => {
    if (!mode.region || !files[0]) { setPicture(undefined); return; }
    if (!mode.picture) { setPicture(files[0]); return; }
    let gone = false;
    setPicture(undefined);
    // A wrong page or a broken file is reported by the run itself.
    mode.picture(files[0], values).then((made) => { if (!gone) setPicture(made); }, () => {});
    return () => { gone = true; };
  }, [mode, files[0], pageValue]);
  const { output, error, busy, share } = state.mode === mode.id ? state : {} as typeof state;
  const settings = mode.fields.filter(({ kind }) => kind !== 'check'), checks = mode.fields.filter(({ kind }) => kind === 'check');
  const control = (field: FileMode['fields'][number]) => <FieldControl key={field.id} field={field} value={values[field.id] ?? ''} context={context} toolId={toolId} rows={4} onChange={(value) => setTyped((current) => ({ ...current, [field.id]: value }))} />;
  const aspect = mode.aspect && values[mode.aspect]?.split(':').map(Number), ratio = aspect && aspect.length === 2 ? aspect[0] / aspect[1] : undefined;
  const results = output?.files ?? [];
  const downloadResults = () => { if (results.length === 1) download(results[0].blob, results[0].name); else void downloadAll(results); keep(); };
  const copy = output?.text ?? [output?.rows?.map(([label, value]) => context.t(label) + ': ' + value).join('\n'), output?.table && [output.table.head.map(context.t), ...output.table.rows].map((row) => row.join('\t')).join('\n')].filter(Boolean).join('\n\n');

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => { event.preventDefault(); if (mode.action && !busy) void start(); }}>
    {modes.length > 1 && <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={mode.id} searchable={modes.length > 12} data={modes.map((item) => ({ value: item.id, label: t(entryNameKey(item.id as EntryId)) }))} onChange={(next) => { if (next) replaceRoute({ page: next, query: '' }); }} /></div>}
    <div className="file-dropzone-field">
      <div id={id + '-label'} className="file-dropzone-label">{t(mode.folder ? 'files.folder' : max > 1 ? 'files.files' : 'files.file')}</div>
      <input ref={input} type="file" hidden multiple={max > 1} {...mode.folder ? { webkitdirectory: '' } : {}} accept={mode.accept} aria-labelledby={id + '-label'} onChange={(event) => { add([...event.currentTarget.files ?? []]); event.currentTarget.value = ''; }} />
      <div className="file-dropzone file-dropzone-empty" data-compact={files.length > 0 || undefined} data-dragging={dragging || undefined} role="button" tabIndex={0} aria-labelledby={id + '-label ' + id + '-title'}
        onClick={() => input.current!.click()} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); input.current!.click(); } }}
        onDragOver={(event) => { if (!event.dataTransfer.types.includes('Files')) return; event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={(event) => { setDragging(false); if (!event.dataTransfer.files.length) return; event.preventDefault(); const folder = mode.folder && droppedFolder(event.dataTransfer.items); if (folder) void folder.then((found) => adding.current(found)); else add([...event.dataTransfer.files]); }}>
        <Upload className="file-dropzone-icon" size={files.length ? 20 : 32} aria-hidden="true" />
        <span id={id + '-title'} className="file-dropzone-title">{t(dragging ? 'common.dropNow' : files.length ? mode.folder ? 'files.changeFolder' : max > 1 ? 'files.addMore' : 'common.changeFile' : mode.folder ? 'files.dropFolder' : max > 1 ? 'files.drop' : 'common.dropFile')}</span>
        {!files.length && mode.hint && <span className="file-dropzone-hint">{context.t(mode.hint)}</span>}
      </div>
      {files.length > 0 && !mode.folder && <ol className="file-list">{files.map((file, index) => <li key={index + file.name}>
        <span className="file-dropzone-name" title={file.name}>{file.name}</span><span className="file-dropzone-size">{formatBytes(file.size, locale)}</span>
        {mode.ordered && files.length > 1 && <>
          <ActionIcon type="button" variant="subtle" size="lg" disabled={index === 0} aria-label={t('files.up', { name: file.name })} onClick={() => move(index, -1)}><ArrowUp size={18} aria-hidden="true" /></ActionIcon>
          <ActionIcon type="button" variant="subtle" size="lg" disabled={index === files.length - 1} aria-label={t('files.down', { name: file.name })} onClick={() => move(index, 1)}><ArrowDown size={18} aria-hidden="true" /></ActionIcon></>}
        <ActionIcon type="button" variant="subtle" size="lg" aria-label={t('common.removeFile', { name: file.name })} onClick={() => setFiles(files.filter((_, at) => at !== index))}><X size={18} aria-hidden="true" /></ActionIcon>
      </li>)}</ol>}
    </div>
    {refused && <ToolError live message={context.t(refused)} />}
    {mode.player && files[0] && <SourcePlayer file={files[0]} start={values.start} end={values.end} onPart={mode.player === 'part' ? (field, value) => setTyped((current) => ({ ...current, [field]: value })) : undefined} />}
    {settings.length > 0 && <div className="tool-options quick-options">{settings.map(control)}</div>}
    {checks.length > 0 && <div className="checkbox-group quick-checks">{checks.map((field) => <Checkbox key={field.id} label={context.t(field.label)} checked={values[field.id] === '1'} onChange={(event) => setTyped((current) => ({ ...current, [field.id]: event.currentTarget.checked ? '1' : '0' }))} />)}</div>}
    {mode.pages && files[0] && <Suspense><PagePicker file={files[0]} value={values[mode.pages.field] ?? ''} arrange={Boolean(mode.pages.arrange)} onChange={(value) => setTyped((current) => ({ ...current, [mode.pages!.field]: value }))} /></Suspense>}
    {mode.region && picture && <RegionPicker file={picture} many={mode.region === 'many'} ratio={ratio} regions={regions.filter(({ page }) => page === shownPage)}
      onChange={(next) => setDrawn({ file: files[0], regions: [...regions.filter(({ page }) => page !== shownPage), ...next.map((area) => ({ ...area, page: shownPage }))] })} />}
    <div role="status" className="file-status">
      {busy && <><span>{t('files.working')}{share !== undefined && ' ' + Math.round(share * 100) + '%'}</span>{share !== undefined && <Progress value={share * 100} aria-label={t('files.working')} />}</>}
    </div>
    {error && <ToolError live message={context.t(error)} />}
    {results.length > 0 && <section className="file-results" aria-label={t('quick.results')} data-busy={busy || undefined}>
      <ul data-single={results.length === 1 || undefined}>{results.slice(0, 60).map((file, index) => <Preview key={index} file={file} single={results.length === 1} />)}</ul>
      {results.length > 60 && <p className="hint">{t('files.more', { count: results.length - 60 })}</p>}
    </section>}
    {output?.rows && <ValueRows rows={output.rows.map(([label, value], index) => ({ id: String(index), label: context.t(label), value }))} label={t('quick.results')} clipboard={clipboard} onCopy={keep} />}
    {output?.text !== undefined && <Textarea label={t('common.output')} readOnly value={output.text} spellCheck={false} classNames={{ input: 'mono-input' }} {...outputRows(output.text, 3, 18)} />}
    {output?.table && <div className="table-scroll quick-table" tabIndex={0} role="region" aria-label={t('quick.table')}><Table striped withTableBorder>
      <Table.Thead><Table.Tr>{output.table.head.map((head, index) => <Table.Th key={index}>{context.t(head)}</Table.Th>)}</Table.Tr></Table.Thead>
      <Table.Tbody>{output.table.rows.slice(0, 500).map((row, index) => <Table.Tr key={index}>{row.map((cell, column) => <Table.Td key={column}>{cell}</Table.Td>)}</Table.Tr>)}</Table.Tbody>
    </Table>{output.table.rows.length > 500 && <p className="hint">{t('quick.more', { count: output.table.rows.length - 500 })}</p>}</div>}
    {output?.note && <p className="hint">{context.t(output.note)}</p>}
    {copy ? <ToolActions clipboard={clipboard} copyValue={copy} onCopy={keep} primary={mode.action ? { label: context.t(mode.action), type: 'submit', disabled: busy } : undefined} onClear={() => { setFiles([]); setTyped({}); }} clearDisabled={!files.length}>
      {output?.textFile && output.text && <FileButton text={output.text} {...output.textFile} />}
      {results.length > 0 && <Button type="button" variant="default" leftSection={<Download size={16} aria-hidden="true" />} onClick={downloadResults}>{t(results.length === 1 ? 'quick.download' : 'files.downloadAll')}</Button>}
    </ToolActions>
      : <div className="actions">
        {mode.action && <Button type="submit" variant={results.length ? 'default' : 'filled'} leftSection={<Play size={16} aria-hidden="true" />} disabled={busy || files.length < min}>{context.t(mode.action)}</Button>}
        {results.length > 0 && <Button type="button" variant="filled" leftSection={<Download size={16} aria-hidden="true" />} onClick={downloadResults}>{t(results.length === 1 ? 'quick.download' : 'files.downloadAll')}</Button>}
        {(files.length > 0 || Object.keys(typed).length > 0) && <Button type="button" variant="subtle" onClick={() => { setFiles([]); setTyped({}); setRefused(undefined); }}>{t('common.clear')}</Button>}
      </div>}
  </Paper>;
}
