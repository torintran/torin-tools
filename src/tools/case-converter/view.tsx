import { Button, Checkbox, Paper, Select, Textarea, TextInput } from '@mantine/core';
import { useContext, useState } from 'react';
import { restoreOptions, useIdleHistory, useToolHistory } from '../../app/history/react.ts';
import { ToolPresetContext, useToolOptions } from '../../app/url-options.ts';
import { useLocale, useT } from '../../i18n/context.tsx';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { outputRows } from '../../shared/autosize.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { ValueRows } from '../../shared/value-rows.tsx';
import { cases, convertCase, maxInputLength, slugify, type CaseName } from './case.ts';

const maxSlugLength = 200;
/** Vietnamese shows how slugs drop diacritics. */
const sampleText = { en: 'Hello World from Torin Tools', vi: 'Xin chào thế giới từ Torin Tools' };
const lengthValid = (value: string) => /^\d{1,3}$/.test(value) && Number(value) <= maxSlugLength;

export default function CaseConverter() {
  const t = useT();
  const [options, setOption] = useToolOptions({
    mode: ['case', 'slug'], case: cases, separator: ['-', '_'], max: lengthValid, lower: ['0', '1'],
  }, { mode: 'case', case: 'camel', separator: '-', max: '0', lower: '1' });
  const { locale } = useLocale();
  const sample = useToolInput(sampleText[locale === 'vi' ? 'vi' : 'en']);
  const input = sample.value;
  const [max, setMax] = useState(options.max);
  const clipboard = useClipboard();
  const isSlug = options.mode === 'slug';
  const pageCase = useContext(ToolPresetContext).case;
  // A page for one style (/snake-case-converter/) shows that style even for a single line.
  const multiline = /\n/.test(input) || pageCase !== undefined;
  const maxField = useFieldError(!lengthValid(max));
  const slug = isSlug && input ? slugify(input, { separator: options.separator as '-' | '_', maxLength: lengthValid(max) ? Number(max) : 0, lowercase: options.lower === '1' }) : '';
  const selected = !isSlug && multiline && input ? convertCase(input, options.case as CaseName) : '';
  const rows = !isSlug && !multiline ? cases.map((name) => ({
    id: name, label: t(('case.case.' + name) as MessageKey), value: input ? convertCase(input, name) : '',
  })) : [];
  const output = isSlug ? slug : selected;

  const history = useToolHistory('case-converter', {
    restore(entry) {
      restoreOptions(entry, setOption, ['mode', 'case', 'separator', 'max', 'lower'] as const);
      if (entry.options?.max && lengthValid(entry.options.max)) setMax(entry.options.max);
      sample.set(entry.input ?? '');
      clipboard.reset();
    },
  });
  // Every case at once for one line, or the chosen case for several lines.
  const fullOutput = output || rows.map((row) => row.label + ': ' + row.value).join('\n');
  const draft = () => ({
    action: options.mode, input, output: fullOutput,
    options: { mode: options.mode, case: options.case, separator: options.separator, max: options.max, lower: options.lower },
  });
  useIdleHistory(history, () => input && fullOutput && !sample.isExample ? draft() : undefined, [fullOutput]);
  const keep = () => { if (input && !sample.isExample) history.commit(draft()); };

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
    <ToolNote>{t('case.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('case.modeLabel')}>
      {(['case', 'slug'] as const).map((next) => <Button key={next} type="button"
        variant={next === options.mode ? 'filled' : 'subtle'} aria-pressed={next === options.mode}
        onClick={() => { setOption('mode', next); clipboard.reset(); }}>
        {t(('case.mode.' + next) as MessageKey)}
      </Button>)}
    </div>
    {isSlug && <>
      <div className="tool-options">
        <Select label={t('case.separator')} value={options.separator}
          data={[{ value: '-', label: t('case.separator.hyphen') }, { value: '_', label: t('case.separator.underscore') }]}
          onChange={(value) => { if (value) setOption('separator', value); }} />
        <TextInput className="quantity-input" label={t('case.maxLength')} description={t('case.maxLengthHint')} type="number"
          min={0} max={maxSlugLength} value={max} {...maxField.inputProps}
          onChange={(event) => { setMax(event.currentTarget.value); setOption('max', event.currentTarget.value); }} />
      </div>
      <div className="checkbox-group">
        <Checkbox label={t('case.lowercase')} checked={options.lower === '1'}
          onChange={(event) => setOption('lower', event.currentTarget.checked ? '1' : '0')} />
      </div>
      {!lengthValid(max) && <ToolError id={maxField.errorId} live message={t('case.error.maxLength', { max: maxSlugLength })} />}
    </>}
    <Textarea label={t('common.input')} value={input} description={t('case.inputHint')} {...sample.fieldProps(() => clipboard.reset())} maxLength={maxInputLength}
      spellCheck={false} autoCapitalize="off" autoCorrect="off" autosize minRows={2} maxRows={12}
      classNames={{ input: 'mono-input' }} placeholder={t(isSlug ? 'case.placeholder.slug' : 'case.placeholder.case')}
      onChange={(event) => { sample.set(event.currentTarget.value); clipboard.reset(); }} />
    {!isSlug && !multiline && <ValueRows rows={rows} label={t('case.results')} clipboard={clipboard} onCopy={keep} />}
    {!isSlug && multiline && <Select label={t('case.case')} value={options.case}
      data={cases.map((value) => ({ value, label: t(('case.case.' + value) as MessageKey) }))}
      onChange={(value) => { if (value) setOption('case', value); }} />}
    {(isSlug || multiline) && <>
      <Textarea label={t('common.output')} readOnly value={output} spellCheck={false} {...outputRows(output, 2, 12)}
        classNames={{ input: 'mono-input' }} />
      <ToolActions copyValue={output} clipboard={clipboard} onCopy={keep}
        onClear={() => { sample.clear(); clipboard.reset(); }} clearDisabled={!input}>
        <ExampleButton onClick={() => { sample.loadExample(); clipboard.reset(); }} />
      </ToolActions>
    </>}
    {!isSlug && !multiline && <ToolActions clipboard={clipboard}
      onClear={() => { sample.clear(); clipboard.reset(); }} clearDisabled={!input}>
      <ExampleButton onClick={() => { sample.loadExample(); clipboard.reset(); }} />
    </ToolActions>}
  </Paper>;
}
