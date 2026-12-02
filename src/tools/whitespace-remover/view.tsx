import { Paper, Textarea } from '@mantine/core';
import { useState } from 'react';
import type { ToolViewProps } from '../../app/tool.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useAutoConvert } from '../../shared/use-auto-convert.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { removeWhitespace } from './strip.ts';

export default function WhitespaceRemover({ recordActivity }: ToolViewProps) {
  const t = useT();
  const [options, setOption] = useToolOptions({ auto: ['0', '1'] }, { auto: '1' });
  const [input, setInput] = useState('');
  const clipboard = useClipboard();
  const conversion = useAutoConvert(input, removeWhitespace, [], options.auto === '1');
  const output = conversion.result ?? '';

  function clearResult() { conversion.reset(); clipboard.reset(); }

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (conversion.auto) return;
    clipboard.reset();
    if (conversion.run() !== undefined) recordActivity('strip');
  }

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off">
    <ToolNote>{t('whitespaceRemover.note')}</ToolNote>
    <div className="tool-toolbar">
      <AutoConvertToggle checked={conversion.auto}
        onChange={(next) => { setOption('auto', next ? '1' : '0'); conversion.setAuto(next); clipboard.reset(); }} />
    </div>
    <div className="editors">
      <Textarea label={t('common.input')} value={input} maxLength={2_000_000} spellCheck={false}
        autoCapitalize="off" autoCorrect="off"
        placeholder={t('whitespaceRemover.placeholder.input')}
        onChange={(event) => { setInput(event.target.value); clearResult(); }} />
      <Textarea label={t('common.output')} readOnly value={output} spellCheck={false}
        placeholder={t('whitespaceRemover.placeholder.output')} />
    </div>
    {conversion.emptyPrompt && <p className="hint" role="status">{t('common.emptyInput')}</p>}
    <ToolActions auto={conversion.auto} primary={{ label: t('whitespaceRemover.stripAction') }}
      copyValue={output} clipboard={clipboard}
      onClear={() => { setInput(''); clearResult(); }} clearDisabled={!input} />
  </Paper>;
}
