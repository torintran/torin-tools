import { Button, Paper, Select, Textarea } from '@mantine/core';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolWarning } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useAutoConvert } from '../../shared/use-auto-convert.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { decodeEntities, encodeEntities, hasReferences, maxInputLength, type EntityForm, type EntityScope } from './entities.ts';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

const sampleHtml = {
  encode: '<a href="/?q=1&lang=vi">Café & "quotes"</a>',
  decode: '&lt;a href=&quot;/?q=1&amp;lang=vi&quot;&gt;Caf&eacute; &amp; &quot;quotes&quot;&lt;/a&gt;',
};

const scopes = ['minimal', 'nonAscii'] as const;
const forms = ['named', 'decimal', 'hex'] as const;

export default function HtmlEntities() {
  const t = useT();
  const [options, setOption] = useToolOptions(
    { mode: ['encode', 'decode'], scope: scopes, form: forms, auto: ['0', '1'] },
    { mode: 'encode', scope: 'minimal', form: 'named', auto: '1' });
  const mode = options.mode;
  const scope = options.scope as EntityScope;
  const form = options.form as EntityForm;
  const sample = useToolInput(sampleHtml[mode as 'encode' | 'decode']);
  const input = sample.value;
  const clipboard = useClipboard();
  const conversion = useAutoConvert(input,
    (value) => mode === 'encode' ? encodeEntities(value, scope, form) : decodeEntities(value),
    [mode, scope, form], options.auto === '1');
  const output = conversion.result ?? '';
  const encodeTwice = mode === 'encode' && Boolean(output) && hasReferences(input);
  const stillEncoded = mode === 'decode' && Boolean(output) && hasReferences(output);

  function clearResult() { conversion.reset(); clipboard.reset(); }

  const history = useToolHistory('html-entities', {
    restore(entry) {
      restoreOptions(entry, setOption, ['mode', 'scope', 'form', 'auto'] as const);
      if (entry.options?.auto) conversion.setAuto(entry.options.auto === '1');
      sample.set(entry.input ?? '');
      clearResult();
    },
  });
  const draft = (text = output) => ({
    action: mode, input, output: text,
    options: { mode, scope, form, auto: options.auto },
  });
  useIdleHistory(history, () => conversion.auto && output && !sample.isExample ? draft() : undefined, [output]);

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (conversion.auto) return;
    clipboard.reset();
    const converted = conversion.run();
    if (converted) history.commit(draft(converted));
  }

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off">
    <ToolNote>{t('entities.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('entities.modeLabel')}>
      {(['encode', 'decode'] as const).map((next) => <Button key={next} type="button"
        variant={next === mode ? 'filled' : 'subtle'} aria-pressed={next === mode}
        onClick={() => { setOption('mode', next); clearResult(); }}>
        {t(('entities.mode.' + next) as MessageKey)}
      </Button>)}
    </div>
    {mode === 'encode' && <div className="tool-options">
      <Select label={t('entities.scope')} value={scope}
        data={scopes.map((value) => ({ value, label: t(('entities.scope.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) { setOption('scope', value); clearResult(); } }} />
      <Select label={t('entities.form')} value={form}
        data={forms.map((value) => ({ value, label: t(('entities.form.' + value) as MessageKey) }))}
        onChange={(value) => { if (value) { setOption('form', value); clearResult(); } }} />
    </div>}
    <div className="tool-toolbar">
      <AutoConvertToggle checked={conversion.auto}
        onChange={(next) => { setOption('auto', next ? '1' : '0'); conversion.setAuto(next); clipboard.reset(); }} />
    </div>
    <div className="editors">
      <Textarea label={t('common.input')} value={input} {...sample.fieldProps(clearResult)} maxLength={maxInputLength} spellCheck={false}
        autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input' }}
        placeholder={t(('entities.placeholder.' + mode) as MessageKey)}
        onChange={(event) => { sample.set(event.currentTarget.value); clearResult(); }} />
      <Textarea label={t('common.output')} readOnly value={output} spellCheck={false} classNames={{ input: 'mono-input' }} />
    </div>
    {encodeTwice && <ToolWarning>{t('entities.warning.encodeTwice')}</ToolWarning>}
    {stillEncoded && <ToolWarning>
      {t('entities.warning.stillEncoded')}{' '}
      <Button type="button" size="compact-sm" variant="default" onClick={() => { sample.set(output); clearResult(); }}>
        {t('entities.decodeAgain')}
      </Button>
    </ToolWarning>}
    {conversion.emptyPrompt && <p className="hint" role="status">{t('common.emptyInput')}</p>}
    <ToolActions auto={conversion.auto} primary={{ label: t(('entities.action.' + mode) as MessageKey) }}
      copyValue={output} clipboard={clipboard} onCopy={() => { if (!sample.isExample) history.commit(draft()); }}
      onClear={() => { sample.clear(); clearResult(); }} clearDisabled={!input}>
      <ExampleButton onClick={() => { sample.loadExample(); clearResult(); }} />
    </ToolActions>
  </Paper>;
}
