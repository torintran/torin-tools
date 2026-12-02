import { Button, Paper, Select, Textarea } from '@mantine/core';
import { useState } from 'react';
import type { ToolViewProps } from '../../app/tool.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useAutoConvert } from '../../shared/use-auto-convert.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { convertUrl, type UrlMode, type UrlScope } from './codec.ts';

function convert(input: string, mode: UrlMode, scope: UrlScope, failed: string) {
  try {
    return { text: convertUrl(input, mode, scope), error: '' };
  } catch (failure) {
    return { text: '', error: failure instanceof Error ? failure.message : failed };
  }
}

const scopes = ['component', 'full', 'form'] as const;

export default function UrlEncoder({ recordActivity }: ToolViewProps) {
  const t = useT();
  const [options, setOption] = useToolOptions(
    { mode: ['encode', 'decode'], scope: scopes, auto: ['0', '1'] },
    { mode: 'encode', scope: 'component', auto: '1' });
  const mode = options.mode as UrlMode;
  const scope = options.scope as UrlScope;
  const [input, setInput] = useState('');
  const clipboard = useClipboard();
  const conversion = useAutoConvert(input, (value) => convert(value, mode, scope, t('urlEncoder.failed')),
    [mode, scope, t], options.auto === '1');
  const result = conversion.result;
  const output = result?.text ?? '';
  const field = useFieldError(Boolean(result?.error));

  function clearResult() { conversion.reset(); clipboard.reset(); }

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (conversion.auto) return;
    clipboard.reset();
    const converted = conversion.run();
    if (converted && !converted.error) recordActivity(mode);
  }

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off">
    <ToolNote>{t('urlEncoder.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('urlEncoder.conversion')}>
      {(['encode', 'decode'] as const).map((next) => <Button key={next} type="button"
        variant={next === mode ? 'filled' : 'subtle'} aria-pressed={next === mode}
        onClick={() => { setOption('mode', next); clearResult(); }}>
        {next === 'encode' ? t('urlEncoder.encode') : t('urlEncoder.decode')}
      </Button>)}
    </div>
    <div className="tool-options">
      <Select label={t('urlEncoder.scope')} value={scope}
        data={[
          { value: 'component', label: t('urlEncoder.scope.component') },
          { value: 'full', label: t('urlEncoder.scope.full') },
          { value: 'form', label: t('urlEncoder.scope.form') },
        ]}
        onChange={(value) => {
          if (value && (scopes as readonly string[]).includes(value)) {
            setOption('scope', value);
            clearResult();
          }
        }} />
    </div>
    <div className="tool-toolbar">
      <AutoConvertToggle checked={conversion.auto}
        onChange={(next) => { setOption('auto', next ? '1' : '0'); conversion.setAuto(next); clipboard.reset(); }} />
    </div>
    <div className="editors">
      <Textarea label={t('common.input')} value={input} maxLength={2_000_000} spellCheck={false}
        autoCapitalize="off" autoCorrect="off" {...field.inputProps}
        placeholder={mode === 'encode' ? t('urlEncoder.placeholder.encode') : t('urlEncoder.placeholder.decode')}
        onChange={(event) => { setInput(event.target.value); clearResult(); }} />
      <Textarea label={t('common.output')} readOnly value={output} spellCheck={false}
        placeholder={t('urlEncoder.placeholder.output')} />
    </div>
    {result?.error && <ToolError id={field.errorId} live={conversion.auto} message={result.error}
      hint={mode === 'decode' ? t('urlEncoder.decodeHint') : undefined} />}
    {conversion.emptyPrompt && <p className="hint" role="status">{t('common.emptyInput')}</p>}
    <ToolActions auto={conversion.auto}
      primary={{ label: mode === 'encode' ? t('urlEncoder.encodeAction') : t('urlEncoder.decodeAction') }}
      copyValue={output} clipboard={clipboard}
      onClear={() => { setInput(''); clearResult(); }} clearDisabled={!input} />
  </Paper>;
}
