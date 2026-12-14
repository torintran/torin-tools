import { Button, Checkbox, Paper, Select, Textarea } from '@mantine/core';
import { useEffect } from 'react';
import { useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { AutoConvertToggle, ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useAutoConvert } from '../../shared/use-auto-convert.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { findPrecisionLoss, formatJson, jsonIndents, parsesAsJsonc, type JsonIndent, type JsonMode } from './format.ts';
import { useToolInput } from '../../shared/use-tool-input.ts';
import { ExampleButton } from '../../shared/example-button.tsx';

/** Example shown on first view: compact for Format, indented for Minify, so the result visibly differs. */
const sampleJson = { format: "{\"name\":\"Torin Tools\",\"version\":\"0.7.0\",\"tags\":[\"json\",\"uuid\",\"base64\"],\"local\":true,\"author\":{\"city\":\"Hồ Chí Minh\",\"since\":2024},\"license\":null}", minify: "{\n  \"name\": \"Torin Tools\",\n  \"version\": \"0.7.0\",\n  \"tags\": [\n    \"json\",\n    \"uuid\",\n    \"base64\"\n  ],\n  \"local\": true,\n  \"author\": {\n    \"city\": \"Hồ Chí Minh\",\n    \"since\": 2024\n  },\n  \"license\": null\n}" };

function convert(input: string, mode: JsonMode, indent: JsonIndent, jsonc: boolean, failed: string) {
  try {
    const text = formatJson(input, mode, indent, { jsonc });
    return { text, error: '', loss: findPrecisionLoss(input), jsoncFix: false };
  } catch (failure) {
    return {
      text: '',
      error: failure instanceof Error ? failure.message : failed,
      loss: undefined,
      jsoncFix: !jsonc && parsesAsJsonc(input),
    };
  }
}

export const jsonOptions = {
  mode: ['format', 'minify'],
  indent: jsonIndents,
  jsonc: ['0', '1'],
  auto: ['0', '1'],
} as const;

export default function JsonFormatter() {
  const t = useT();
  const [options, setOption] = useToolOptions(jsonOptions, { mode: 'format', indent: '2', jsonc: '0', auto: '1' });
  const mode = options.mode as JsonMode;
  const indent = options.indent as JsonIndent;
  const jsonc = options.jsonc === '1';
  const sample = useToolInput(sampleJson[options.mode as JsonMode]);
  const input = sample.value;
  const clipboard = useClipboard();
  const conversion = useAutoConvert(input,
    (value) => convert(value, mode, indent, jsonc, t('jsonFormatter.failed')),
    [mode, indent, jsonc, t], options.auto === '1');
  const result = conversion.result;
  const output = result?.text ?? '';
  const field = useFieldError(Boolean(result?.error));

  function clearResult() { conversion.reset(); clipboard.reset(); }

  const history = useToolHistory('json-formatter', {
    restore(entry) {
      for (const key of ['mode', 'indent', 'jsonc', 'auto'] as const) {
        const value = entry.options?.[key];
        if (value && (jsonOptions[key] as readonly string[]).includes(value)) setOption(key, value);
      }
      if (entry.options?.auto) conversion.setAuto(entry.options.auto === '1');
      sample.set(entry.input ?? '');
      clearResult();
    },
  });
  const draft = () => ({ action: mode, input, output, options: { mode, indent, jsonc: jsonc ? '1' : '0' } });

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

  function enableJsonc() {
    setOption('jsonc', '1');
    clipboard.reset();
    if (!conversion.auto) conversion.run((value) => convert(value, mode, indent, true, t('jsonFormatter.failed')));
  }

  const loss = result?.loss;

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off">
    <ToolNote>{t('jsonFormatter.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('jsonFormatter.conversion')}>
      {(['format', 'minify'] as const).map((next) => <Button key={next} type="button"
        variant={next === mode ? 'filled' : 'subtle'} aria-pressed={next === mode}
        onClick={() => { setOption('mode', next); clearResult(); }}>
        {next === 'format' ? t('jsonFormatter.format') : t('jsonFormatter.minify')}
      </Button>)}
    </div>
    {mode === 'format' && <div className="tool-options">
      <Select label={t('jsonFormatter.indent')} value={indent}
        data={jsonIndents.map((value) => ({
          value,
          label: t(('jsonFormatter.indent.' + value) as MessageKey),
        }))}
        onChange={(value) => {
          if (value && jsonIndents.includes(value as JsonIndent)) {
            setOption('indent', value);
            clearResult();
          }
        }} />
    </div>}
    <div className="tool-toolbar">
      <Checkbox label={t('jsonFormatter.jsonc')} checked={jsonc}
        onChange={(event) => { setOption('jsonc', event.currentTarget.checked ? '1' : '0'); clearResult(); }} />
      <AutoConvertToggle checked={conversion.auto}
        onChange={(next) => { setOption('auto', next ? '1' : '0'); conversion.setAuto(next); clipboard.reset(); }} />
    </div>
    <div className="editors">
      <Textarea label={t('common.input')} value={input} {...sample.fieldProps(clearResult)} maxLength={2_000_000} spellCheck={false}
        autoCapitalize="off" autoCorrect="off" {...field.inputProps}
        placeholder={t('jsonFormatter.placeholder.input')}
        onChange={(event) => { sample.set(event.target.value); clearResult(); }} />
      <div className="output-column">
        {loss && loss.count > 0 && <ToolWarning>
          <strong>{t('jsonFormatter.precision', { count: loss.count })}</strong>
          <ul className="precision-list">{loss.samples.map((sample, index) => <li key={index}>
            {t('jsonFormatter.precisionLine', { line: sample.line, source: sample.source, parsed: sample.parsed })}
          </li>)}</ul>
        </ToolWarning>}
        <Textarea label={t('common.output')} readOnly value={output} spellCheck={false}
          placeholder={t('jsonFormatter.placeholder.output')} />
      </div>
    </div>
    {result?.error && <ToolError id={field.errorId} live={conversion.auto} message={result.error}
      hint={result.jsoncFix ? t('jsonFormatter.jsoncHint') : t('jsonFormatter.syntaxHint')}
      fix={result.jsoncFix ? { label: t('jsonFormatter.enableJsonc'), onClick: enableJsonc } : undefined} />}
    {conversion.emptyPrompt && <p className="hint" role="status">{t('jsonFormatter.empty')}</p>}
    <ToolActions auto={conversion.auto}
      primary={{ label: mode === 'format' ? t('jsonFormatter.formatAction') : t('jsonFormatter.minifyAction') }}
      copyValue={output} clipboard={clipboard} onCopy={() => { if (!sample.isExample) history.commit(draft()); }}
      onClear={() => { sample.clear(); clearResult(); }} clearDisabled={!input}>
      <ExampleButton onClick={() => { sample.loadExample(); clearResult(); }} />
    </ToolActions>
  </Paper>;
}
