import { Button, Checkbox, Paper, Select, Textarea, TextInput } from '@mantine/core';
import { Printer } from 'lucide-react';
import { useContext, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useToolHistory } from '../../app/history/react.ts';
import { replaceRoute } from '../../app/router.ts';
import { ToolPresetContext } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import { cleanHtml } from '../../shared/clean-html.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import { FileDropzone } from '../../shared/file-dropzone.tsx';
import { entryNameKey } from '../../shared/quick-tool/define.ts';
import { pick, type L } from '../../shared/quick-tool/types.ts';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { escapeHtml, renderPreview } from '../markdown-preview/markdown.ts';

const modes = ['text-to-pdf', 'markdown-to-pdf', 'html-to-pdf', 'docx-to-pdf'] as const;
const samples: Record<typeof modes[number], L> = {
  'text-to-pdf': ['Meeting notes\n\n- Budget approved\n- Next meeting on Monday', 'Biên bản họp\n\n- Ngân sách đã duyệt\n- Họp tiếp vào thứ Hai'],
  'markdown-to-pdf': ['# Project plan\n\nWe start in **March**.\n\n| Step | Weeks |\n| --- | --- |\n| Design | 2 |\n| Build | 6 |', '# Kế hoạch dự án\n\nBắt đầu vào **tháng Ba**.\n\n| Bước | Số tuần |\n| --- | --- |\n| Thiết kế | 2 |\n| Xây dựng | 6 |'],
  'html-to-pdf': ['<h1>Report</h1>\n<p>Sales grew by <strong>12%</strong>.</p>', '<h1>Báo cáo</h1>\n<p>Doanh số tăng <strong>12%</strong>.</p>'],
  'docx-to-pdf': '',
};

/** Shows a document as a sheet of paper and hands it to the browser's print window, which writes the PDF with real text. */
export default function TextToPdf() {
  const t = useT();
  const { locale } = useLocale();
  const preset = useContext(ToolPresetContext).mode;
  const mode = modes.find((id) => id === preset) ?? modes[0];
  const input = useToolInput(pick(samples[mode], locale));
  const [title, setTitle] = useState('');
  const [size, setSize] = useState('16');
  const [face, setFace] = useState('sans');
  const [breaks, setBreaks] = useState(false);
  const [file, setFile] = useState<File>();
  const [notice, setNotice] = useState('');
  const [word, setWord] = useState<{ html?: string; error?: boolean }>({});
  const text = useDeferredValue(input.value);
  useEffect(() => {
    let gone = false;
    setWord({});
    if (file) void import('../docx-converter/docx.ts').then(({ docxToHtml }) => docxToHtml(file)).then((html) => { if (!gone) setWord({ html }); }, () => { if (!gone) setWord({ error: true }); });
    return () => { gone = true; };
  }, [file]);
  const html = useMemo(() => mode === 'docx-to-pdf' ? word.html ?? '' : mode === 'markdown-to-pdf' ? renderPreview(text) : mode === 'html-to-pdf' ? cleanHtml(text) : text && `<pre class="sheet-text">${escapeHtml(text)}</pre>`, [mode, text, word.html]);
  const history = useToolHistory('text-to-pdf', { restore(entry) { input.set(entry.input ?? ''); if (modes.some((id) => id === entry.action)) replaceRoute({ page: entry.action!, query: '' }); } });
  function print() {
    if (!input.isExample && mode !== 'docx-to-pdf') history.commit({ action: mode, input: input.value, output: '' });
    const before = document.title;
    // Browsers suggest the page title as the file name.
    document.title = title.trim() || file?.name.replace(/\.docx$/i, '') || 'document';
    window.addEventListener('afterprint', () => { document.title = before; }, { once: true });
    window.print();
  }
  return <Paper className="panel">
    <div className="invoice-form">
      <div className="tool-options quick-mode"><Select label={t('quick.mode')} value={mode} data={modes.map((id) => ({ value: id, label: t(entryNameKey(id)) }))} onChange={(id) => { if (id) replaceRoute({ page: id, query: '' }); }} /></div>
      {mode === 'docx-to-pdf'
        ? <FileDropzone label={t('files.file')} accept=".docx" hint={t('sheet.docxHint')} file={file} onChange={(next) => { setNotice(''); setFile(next ?? undefined); }} onInvalidDrop={() => setNotice(t('common.dropSingleFile'))} />
        : <Textarea label={mode === 'markdown-to-pdf' ? 'Markdown' : mode === 'html-to-pdf' ? 'HTML' : t('common.input')} placeholder={t('sheet.placeholder')} value={input.value} {...input.fieldProps()} maxLength={500_000} rows={10} spellCheck={false} classNames={{ input: 'mono-input' }} onChange={(event) => input.set(event.target.value)} />}
      {notice && <ToolError live message={notice} />}
      {word.error && <ToolError live message={t('sheet.docxError')} />}
      <div className="tool-options">
        <TextInput label={t('sheet.name')} value={title} maxLength={120} autoComplete="off" placeholder="document" onChange={(event) => setTitle(event.currentTarget.value)} />
        <Select label={t('sheet.font')} value={face} data={[{ value: 'sans', label: t('sheet.sans') }, { value: 'serif', label: t('sheet.serif') }, { value: 'mono', label: t('sheet.mono') }]} onChange={(value) => { if (value) setFace(value); }} />
        <Select label={t('sheet.size')} value={size} data={[['13', '10 pt'], ['15', '11 pt'], ['16', '12 pt'], ['19', '14 pt'], ['24', '18 pt']].map(([value, label]) => ({ value, label }))} onChange={(value) => { if (value) setSize(value); }} />
      </div>
      {mode !== 'text-to-pdf' && <div className="checkbox-group"><Checkbox label={t('sheet.breaks')} checked={breaks} onChange={(event) => setBreaks(event.currentTarget.checked)} /></div>}
      <div className="actions">
        <Button type="button" leftSection={<Printer size={16} aria-hidden="true" />} disabled={!html} onClick={print}>{t('invoice.print')}</Button>
        {mode !== 'docx-to-pdf' && <ExampleButton onClick={input.loadExample} />}
        <Button type="button" variant="subtle" disabled={!input.value && !file} onClick={() => { input.clear(); setFile(undefined); }}>{t('common.clear')}</Button>
      </div>
      <p className="hint">{t('sheet.hint')}</p>
    </div>
    {html && <article className={`invoice-paper html-preview sheet is-${face}`} data-breaks={breaks || undefined} style={{ fontSize: size + 'px' }} aria-label={t('quick.preview')} dangerouslySetInnerHTML={{ __html: html }} />}
  </Paper>;
}
