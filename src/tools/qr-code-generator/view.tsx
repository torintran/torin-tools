import { Button, Paper, Select, Textarea, TextInput } from '@mantine/core';
import { Download } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { contrastRatio, formatColor, luminance, parseColor } from '../color-converter/color.ts';
import { drawQr, eccLevels, makeQr, QrInputError, qrPath, qrSvg, type Ecc } from './qr.ts';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

const sampleUrl = 'https://tools.torintran.com/';

const inRange = (min: number, max: number) => (value: string) => /^\d{1,4}$/.test(value) && Number(value) >= min && Number(value) <= max;
const sizeValid = inRange(64, 2048);
const marginValid = inRange(0, 16);

function solidHex(value: string) {
  try {
    const { color } = parseColor(value);
    return color.alpha === 1 ? { hex: formatColor(color).hex, rgb: color } : undefined;
  } catch {
    return undefined;
  }
}

export default function QrCodeGenerator() {
  const t = useT();
  const [options, setOption] = useToolOptions({ ecc: eccLevels, size: sizeValid, margin: marginValid }, { ecc: 'M', size: '512', margin: '4' });
  const sample = useToolInput(sampleUrl);
  const text = sample.value;
  const [size, setSize] = useState(options.size);
  const [margin, setMargin] = useState(options.margin);
  const [foregroundText, setForeground] = useState('#000000');
  const [backgroundText, setBackground] = useState('#FFFFFF');
  const [status, setStatus] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const ecc = options.ecc as Ecc;
  const foreground = solidHex(foregroundText);
  const background = solidHex(backgroundText);
  const sizeField = useFieldError(!sizeValid(size));
  const marginField = useFieldError(!marginValid(margin));

  const result = useMemo(() => {
    if (!text) return undefined;
    try { return { qr: makeQr(text, ecc) }; } catch (error) { if (error instanceof QrInputError) return { error }; throw error; }
  }, [text, ecc]);
  const qr = result?.qr;
  const ready = qr && foreground && background && sizeValid(size) && marginValid(margin);
  const render = ready ? { margin: Number(margin), foreground: foreground.hex, background: background.hex, pixels: Number(size) } : undefined;
  const ratio = foreground && background ? contrastRatio(foreground.rgb, background.rgb) : undefined;
  const inverted = foreground && background && luminance(foreground.rgb) > luminance(background.rgb);

  useEffect(() => {
    if (qr && render && canvas.current) drawQr(canvas.current, qr, render);
  });

  const history = useToolHistory('qr-code-generator', {
    restore(entry) {
      restoreOptions(entry, setOption, ['ecc', 'size', 'margin'] as const);
      if (entry.options?.size && sizeValid(entry.options.size)) setSize(entry.options.size);
      if (entry.options?.margin && marginValid(entry.options.margin)) setMargin(entry.options.margin);
      if (entry.extra?.foreground) setForeground(entry.extra.foreground);
      if (entry.extra?.background) setBackground(entry.extra.background);
      sample.set(entry.input ?? '');
      setStatus('');
    },
  });
  /** The content, colors and the QR code as SVG, so it can be copied again from history. */
  const svg = qr && render ? qrSvg(qr, render) : '';
  const draft = () => ({
    action: 'generate', input: text, output: svg,
    extra: { foreground: foregroundText, background: backgroundText }, options: { ecc, size, margin },
  });
  const keep = () => { if (svg && !sample.isExample) history.commit(draft()); };
  useIdleHistory(history, () => svg && !sample.isExample ? draft() : undefined, [svg]);

  function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function pngBlob() {
    return new Promise<Blob | null>((resolve) => canvas.current ? canvas.current.toBlob(resolve, 'image/png') : resolve(null));
  }

  async function copyImage() {
    try {
      const blob = await pngBlob();
      if (!blob || typeof ClipboardItem === 'undefined') throw new Error('unsupported');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setStatus(t('qr.copied'));
    } catch {
      setStatus(t('qr.copyUnavailable'));
    }
  }

  const tooLong = result?.error?.code === 'tooLong' ? result.error : undefined;
  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
    <ToolNote>{t('qr.note')}</ToolNote>
    <Textarea label={t('qr.content')} value={text} description={t('qr.contentHint')} {...sample.fieldProps(() => setStatus(''))} maxLength={4000} autosize minRows={2} maxRows={8}
      spellCheck={false} placeholder="https://example.com" onChange={(event) => { sample.set(event.currentTarget.value); setStatus(''); }} />
    {tooLong && <ToolError live message={t('qr.error.tooLong', { bytes: tooLong.bytes.toLocaleString(), max: tooLong.max.toLocaleString(), ecc })}
      hint={ecc !== 'L' ? t('qr.error.tooLongHint') : undefined} />}
    <div className="tool-options">
      <Select label={t('qr.ecc')} value={ecc} data={eccLevels.map((level) => ({ value: level, label: t(('qr.ecc.' + level) as MessageKey) }))}
        onChange={(value) => { if (value) setOption('ecc', value); }} />
      <TextInput className="quantity-input" label={t('qr.size')} type="number" min={64} max={2048} value={size} {...sizeField.inputProps}
        error={!sizeValid(size) ? t('qr.error.size') : undefined}
        onChange={(event) => { setSize(event.currentTarget.value); setOption('size', event.currentTarget.value); }} />
      <TextInput className="quantity-input" label={t('qr.margin')} type="number" min={0} max={16} value={margin} {...marginField.inputProps}
        error={!marginValid(margin) ? t('qr.error.margin') : undefined}
        onChange={(event) => { setMargin(event.currentTarget.value); setOption('margin', event.currentTarget.value); }} />
    </div>
    <div className="tool-options">
      {([['foreground', foregroundText, setForeground, foreground], ['background', backgroundText, setBackground, background]] as const)
        .map(([id, value, set, parsed]) => <TextInput key={id} label={t(('qr.' + id) as MessageKey)} value={value} maxLength={60}
          spellCheck={false} classNames={{ input: 'mono-input' }} error={parsed ? undefined : t('qr.error.color')}
          leftSection={<span className="color-chip" style={{ background: parsed?.hex ?? 'transparent' }} aria-hidden="true" />}
          onChange={(event) => set(event.currentTarget.value)} />)}
    </div>
    {qr && margin !== '' && Number(margin) < 4 && <ToolWarning>{t('qr.warning.margin')}</ToolWarning>}
    {ratio !== undefined && ratio < 4 && <ToolWarning>{t('qr.warning.contrast', { ratio: ratio.toFixed(1) })}</ToolWarning>}
    {inverted && <ToolWarning>{t('qr.warning.inverted')}</ToolWarning>}
    {qr && render && <figure className="qr-preview">
      <svg viewBox={'0 0 ' + (qr.size + render.margin * 2) + ' ' + (qr.size + render.margin * 2)} role="img"
        aria-label={t('qr.previewLabel', { version: qr.version })} shapeRendering="crispEdges">
        <rect width="100%" height="100%" fill={render.background} />
        <path fill={render.foreground} d={qrPath(qr, render.margin)} />
      </svg>
      <figcaption className="hint">{t('qr.info', { version: qr.version, modules: qr.size, ecc })}</figcaption>
      <canvas ref={canvas} hidden />
    </figure>}
    <ToolActions clipboard={undefined} onClear={() => { sample.clear(); setStatus(''); }} clearDisabled={!text}>
      <Button type="button" variant="filled" disabled={!render} leftSection={<Download size={16} aria-hidden="true" />}
        onClick={() => { keep(); void pngBlob().then((blob) => { if (blob) download(blob, 'qr-code.png'); }); }}>{t('qr.downloadPng')}</Button>
      <Button type="button" variant="default" disabled={!render} leftSection={<Download size={16} aria-hidden="true" />}
        onClick={() => { if (svg) { keep(); download(new Blob([svg], { type: 'image/svg+xml' }), 'qr-code.svg'); } }}>{t('qr.downloadSvg')}</Button>
      <Button type="button" variant="default" disabled={!render} onClick={() => { keep(); void copyImage(); }}>{t('qr.copyImage')}</Button>
      <ExampleButton onClick={() => { sample.loadExample(); setStatus(''); }} />
      <span role="status" className="clipboard-status">{status}</span>
    </ToolActions>
  </Paper>;
}
