import { Paper, Select, Textarea } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { useAutoConvert } from '../../shared/use-auto-convert.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { charsets, type Charset } from './charset.ts';
import { convertText, type FileOptions, type TextOptions } from './convert.ts';
import { Base64Options, defaultBase64Options } from './options.tsx';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

const sampleText = { encode: "Hello, Torin Tools! Xin chào 👋", decode: 'SGVsbG8sIFRvcmluIFRvb2xzISBYaW4gY2jDoG8g8J+Riw==' };

function convert(input: string, settings: FileOptions, charset: Charset | 'auto', failed: string) {
  const options: TextOptions = settings.mode === 'encode'
    ? { ...settings, charset: charset === 'auto' ? 'utf-8' : charset }
    : { ...settings, charset };
  try {
    return { ...convertText(input, options), error: '' };
  } catch (failure) {
    return { text: '', error: failure instanceof Error ? failure.message : failed, charset: undefined };
  }
}

export function Base64Text() {
  const t = useT();
  const [urlOptions, setOption] = useToolOptions({ mode: ['encode', 'decode'], auto: ['0', '1'] }, { mode: 'encode', auto: '1' });
  const [settings, setSettings] = useState<FileOptions>(() => urlOptions.mode === 'decode'
    ? { ...defaultBase64Options, mode: 'decode', alphabet: 'auto' }
    : defaultBase64Options);
  const sample = useToolInput(sampleText[settings.mode]);
  const input = sample.value;
  const [charset, setCharset] = useState<Charset | 'auto'>('utf-8');
  const clipboard = useClipboard();
  const conversion = useAutoConvert(input, (value) => convert(value, settings, charset, t('base64.failed')),
    [settings, charset, t], urlOptions.auto === '1');
  const result = conversion.result;
  const output = result?.text ?? '';
  const field = useFieldError(Boolean(result?.error));

  function clearResult() { conversion.reset(); clipboard.reset(); }

  const history = useToolHistory('base64', {
    restore(entry) {
      const mode = entry.options?.mode === 'decode' ? 'decode' : 'encode';
      setOption('mode', mode);
      setSettings(mode === 'decode' ? { ...defaultBase64Options, mode: 'decode', alphabet: 'auto' } : defaultBase64Options);
      sample.set(entry.input ?? '');
      clearResult();
    },
  });
  const draft = () => ({ action: settings.mode, input, output, options: { mode: settings.mode } });

  // Auto-convert: keep the result once typing pauses (one entry per editing session). Examples are never kept.
  useEffect(() => {
    if (conversion.auto && output && !sample.isExample) history.commitIdle(draft());
    else history.cancelIdle();
  }, [output]); // eslint-disable-line react-hooks/exhaustive-deps

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (conversion.auto) return;
    clipboard.reset();
    const converted = conversion.run();
    if (converted && !converted.error) {
      history.commit({ ...draft(), output: converted.text });
    }
  }

  const charsetOptions = charsets.map(([value, label]) => ({
    value,
    label: value === 'windows-1258' ? t('base64.charset.windows1258') : label,
  }));

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off">
    <Base64Options value={settings} change={(next) => {
      if (next.mode === 'encode' && charset === 'auto') setCharset('utf-8');
      if (next.mode !== settings.mode) setOption('mode', next.mode);
      setSettings(next);
      clearResult();
    }}>
      <Select label={t('base64.charset')} value={charset}
        data={[...(settings.mode === 'decode' ? [{ value: 'auto', label: t('common.autoDetect') }] : []),
          ...charsetOptions]}
        onChange={(value) => { if (value) { setCharset(value as Charset | 'auto'); clearResult(); } }} />
    </Base64Options>
    <div className="tool-toolbar">
      <AutoConvertToggle checked={conversion.auto}
        onChange={(next) => { setOption('auto', next ? '1' : '0'); conversion.setAuto(next); clipboard.reset(); }} />
    </div>
    <div className="editors">
      <Textarea label={t('common.input')} value={input} {...sample.fieldProps(clearResult)} maxLength={2_000_000} spellCheck={false} autoCapitalize="off" autoCorrect="off"
        {...field.inputProps}
        placeholder={settings.mode === 'encode' ? t('base64.placeholder.encode') : t('base64.placeholder.decode')}
        onChange={(event) => { sample.set(event.target.value); clearResult(); }} />
      <Textarea label={t('common.output')} readOnly value={output} spellCheck={false} placeholder={t('base64.placeholder.output')} />
    </div>
    {result?.error && <ToolError id={field.errorId} live={conversion.auto} message={result.error}
      hint={settings.mode === 'decode' ? t('base64.decodeHint') : undefined} />}
    {conversion.emptyPrompt && <p className="hint" role="status">{t('common.emptyInput')}</p>}
    {charset === 'auto' && result?.charset && <p className="hint">{t('base64.detected', {
      charset: result.charset === 'windows-1258'
        ? t('base64.charset.windows1258')
        : charsets.find(([id]) => id === result.charset)?.[1] ?? t('base64.charset.mixed'),
    })}</p>}
    <ToolActions auto={conversion.auto}
      primary={{ label: settings.mode === 'encode' ? t('base64.encodeText') : t('base64.decodeText') }}
      copyValue={output} clipboard={clipboard} onCopy={() => { if (!sample.isExample) history.commit(draft()); }}
      onClear={() => { sample.clear(); clearResult(); }} clearDisabled={!input}>
      <ExampleButton onClick={() => { sample.loadExample(); clearResult(); }} />
    </ToolActions>
  </Paper>;
}
