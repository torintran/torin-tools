import { Button, Checkbox, Paper, Select, Textarea, TextInput } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { ToolViewProps } from '../../app/tool.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import {
  ambiguous, generatePassword, generateToken, maxCount, maxLength, minLength, PasswordError, passwordEntropy,
  setNames, sets, strength, tokenEntropy, type PasswordOptions, type SetName, type TokenFormat,
} from './generate.ts';

const flag = ['0', '1'] as const;
const inRange = (min: number, max: number) => (value: string) => /^\d{1,3}$/.test(value) && Number(value) >= min && Number(value) <= max;
const formats = ['hex', 'base64url', 'alphanumeric'] as const;
const minSize = 8;
const maxSize = 256;

export default function PasswordGenerator({ recordActivity }: ToolViewProps) {
  const t = useT();
  const [options, setOption] = useToolOptions({
    mode: ['password', 'token'], length: inRange(minLength, maxLength), count: inRange(1, maxCount),
    lower: flag, upper: flag, digits: flag, symbols: flag, ambiguous: flag, each: flag,
    format: formats, size: inRange(minSize, maxSize),
  }, {
    mode: 'password', length: '20', count: '1', lower: '1', upper: '1', digits: '1', symbols: '1', ambiguous: '0', each: '1',
    format: 'hex', size: '32',
  });
  const [length, setLength] = useState(options.length);
  const [count, setCount] = useState(options.count);
  const [size, setSize] = useState(options.size);
  const [symbols, setSymbols] = useState<string>(sets.symbols);
  const [output, setOutput] = useState('');
  const [error, setError] = useState<MessageKey>();
  const clipboard = useClipboard();
  const isPassword = options.mode === 'password';
  const format = options.format as TokenFormat;

  const passwordOptions: PasswordOptions = {
    length: Number(length),
    include: Object.fromEntries(setNames.map((name) => [name, options[name] === '1'])) as Record<SetName, boolean>,
    symbols,
    excludeAmbiguous: options.ambiguous === '1',
    requireEach: options.each === '1',
  };
  const lengthValid = inRange(minLength, maxLength)(length);
  const countValid = inRange(1, maxCount)(count);
  const sizeValid = inRange(minSize, maxSize)(size);
  const bits = isPassword ? (lengthValid ? passwordEntropy(passwordOptions) : 0) : sizeValid ? tokenEntropy(format, Number(size)) : 0;
  const lengthField = useFieldError(!lengthValid);
  const countField = useFieldError(!countValid);
  const sizeField = useFieldError(!sizeValid);

  function generate(record = false) {
    clipboard.reset();
    if (!countValid || (isPassword ? !lengthValid : !sizeValid)) { setOutput(''); setError(undefined); return; }
    try {
      const list = Array.from({ length: Number(count) }, () => isPassword
        ? generatePassword(passwordOptions)
        : generateToken(format, Number(size)));
      setOutput(list.join('\n'));
      setError(undefined);
      if (record) recordActivity(options.mode);
    } catch (failure) {
      setOutput('');
      setError(failure instanceof PasswordError ? `password.error.${failure.code}` as MessageKey : 'password.failed');
    }
  }

  // New settings give new values right away, like most generators; nothing is kept after leaving the page.
  useEffect(() => { generate(); }, [options.mode, length, count, size, symbols, options.lower, options.upper, // eslint-disable-line react-hooks/exhaustive-deps
    options.digits, options.symbols, options.ambiguous, options.each, options.format]);

  const level = strength(bits);

  return <Paper component="form" className="panel" autoComplete="off"
    onSubmit={(event) => { event.preventDefault(); generate(true); }}>
    <ToolNote>{t('password.note')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('password.modeLabel')}>
      {(['password', 'token'] as const).map((next) => <Button key={next} type="button"
        variant={next === options.mode ? 'filled' : 'subtle'} aria-pressed={next === options.mode}
        onClick={() => setOption('mode', next)}>
        {t(('password.mode.' + next) as MessageKey)}
      </Button>)}
    </div>
    {isPassword ? <>
      <div className="tool-options">
        <TextInput className="quantity-input" label={t('password.length', { min: minLength, max: maxLength })} type="number"
          min={minLength} max={maxLength} value={length} {...lengthField.inputProps}
          onChange={(event) => { setLength(event.currentTarget.value); setOption('length', event.currentTarget.value); }} />
        <TextInput className="quantity-input" label={t('password.count', { max: maxCount })} type="number"
          min={1} max={maxCount} value={count} {...countField.inputProps}
          onChange={(event) => { setCount(event.currentTarget.value); setOption('count', event.currentTarget.value); }} />
      </div>
      <fieldset className="checkbox-group">
        <legend>{t('password.include')}</legend>
        {setNames.map((name) => <Checkbox key={name} label={t(('password.set.' + name) as MessageKey)}
          checked={options[name] === '1'} onChange={(event) => setOption(name, event.currentTarget.checked ? '1' : '0')} />)}
      </fieldset>
      {options.symbols === '1' && <TextInput label={t('password.symbols')} description={t('password.symbolsHint')}
        value={symbols} maxLength={100} spellCheck={false} classNames={{ input: 'mono-input' }}
        onChange={(event) => setSymbols(event.currentTarget.value)} />}
      <div className="checkbox-group">
        <Checkbox label={t('password.ambiguous', { chars: ambiguous })} checked={options.ambiguous === '1'}
          onChange={(event) => setOption('ambiguous', event.currentTarget.checked ? '1' : '0')} />
        <Checkbox label={t('password.each')} checked={options.each === '1'}
          onChange={(event) => setOption('each', event.currentTarget.checked ? '1' : '0')} />
      </div>
      {!lengthValid && <ToolError id={lengthField.errorId} live message={t('password.error.length', { min: minLength, max: maxLength })} />}
    </> : <>
      <div className="tool-options">
        <Select label={t('password.format')} value={format}
          data={formats.map((value) => ({ value, label: t(('password.format.' + value) as MessageKey) }))}
          onChange={(value) => { if (value) setOption('format', value); }} />
        <TextInput className="quantity-input" type="number" min={minSize} max={maxSize} value={size} {...sizeField.inputProps}
          label={t(format === 'alphanumeric' ? 'password.sizeChars' : 'password.sizeBytes', { min: minSize, max: maxSize })}
          onChange={(event) => { setSize(event.currentTarget.value); setOption('size', event.currentTarget.value); }} />
        <TextInput className="quantity-input" label={t('password.count', { max: maxCount })} type="number"
          min={1} max={maxCount} value={count} {...countField.inputProps}
          onChange={(event) => { setCount(event.currentTarget.value); setOption('count', event.currentTarget.value); }} />
      </div>
      {!sizeValid && <ToolError id={sizeField.errorId} live message={t('password.error.size', { min: minSize, max: maxSize })} />}
    </>}
    {!countValid && <ToolError id={countField.errorId} live message={t('password.error.count', { max: maxCount })} />}
    {error && <ToolError live message={t(error, { min: minLength, max: maxLength })} />}
    {bits > 0 && <p className="hint" role="status">
      {t('password.entropy', { bits: Math.floor(bits) })} <strong className="strength" data-level={level}>{t(('password.strength.' + level) as MessageKey)}</strong>
    </p>}
    <Textarea label={t('common.output')} readOnly value={output} spellCheck={false} autosize minRows={2} maxRows={12}
      classNames={{ input: 'mono-input' }} />
    <ToolActions primary={{ label: isPassword ? t('password.action.password') : t('password.action.token') }}
      copyValue={output} clipboard={clipboard} />
  </Paper>;
}
