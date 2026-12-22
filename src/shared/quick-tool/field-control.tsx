import '@mantine/core/styles/ActionIcon.css';
import '@mantine/core/styles/PasswordInput.css';
import '@mantine/core/styles/ColorSwatch.css';
import '@mantine/core/styles/ColorPicker.css';
import '@mantine/core/styles/ColorInput.css';
import { ColorInput, Input, PasswordInput, Select, Textarea, TextInput, type TextareaProps } from '@mantine/core';
import { useT } from '../../i18n/context.tsx';
import { SignaturePad } from '../file-tool/signature-pad.tsx';
import { maxTextLength, type Context, type Field } from './types.ts';

/** One labelled input of a quick tool or file tool. Checkboxes are drawn by the caller, in a group. */
export function FieldControl({ field, value, context, toolId, rows = 12, isExample = false, inputProps, onChange }: {
  field: Field;
  value: string;
  context: Context;
  toolId: string;
  rows?: number;
  isExample?: boolean;
  inputProps?: TextareaProps;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const label = context.t(field.label);
  const placeholder = field.placeholder ?? (field.kind === 'number' || field.kind === 'text' ? field.example : undefined);
  const common = {
    label,
    description: field.hint && context.t(field.hint),
    placeholder: placeholder && context.t(placeholder),
  };
  if (field.kind === 'select') return <Select {...common} value={value} searchable={field.options!.length > 12}
    data={field.options!.map(([option, name]) => ({ value: option, label: context.t(name) }))}
    onChange={(next) => { if (next) onChange(next); }} />;
  if (field.kind === 'area') return <Textarea {...common} value={value} maxLength={maxTextLength} spellCheck={false}
    autoCapitalize="off" autoCorrect="off" rows={rows} classNames={{ input: 'mono-input' }}
    {...inputProps}
    onFocus={(event) => { if (isExample) event.currentTarget.select(); }}
    onChange={(event) => onChange(event.currentTarget.value)} />;
  if (field.kind === 'range') return <Input.Wrapper label={label + ': ' + value + (field.unit ? ' ' + context.t(field.unit) : '')} description={common.description} labelProps={{ htmlFor: toolId + '-' + field.id }}>
    <input id={toolId + '-' + field.id} className="quick-range" type="range" min={field.min} max={field.max} step={field.step ?? 1} value={value}
      onChange={(event) => onChange(event.currentTarget.value)} />
  </Input.Wrapper>;
  if (field.kind === 'color') return <ColorInput size="md" {...common} value={value} format="hex" eyeDropperButtonProps={{ 'aria-label': t('quick.pickColor') }}
    onChange={(next) => onChange(next)} />;
  if (field.kind === 'drawing') return <SignaturePad label={label} value={value} onChange={onChange} />;
  if (field.kind === 'password') return <PasswordInput size="md" {...common} value={value} maxLength={2_000} autoComplete="off"
    onChange={(event) => onChange(event.currentTarget.value)} />;
  return <TextInput {...common} value={value} type={field.kind} maxLength={2_000}
    {...(field.kind === 'number' ? { step: 'any', min: field.min, max: field.max, inputMode: 'decimal' as const } : {})}
    autoComplete="off" spellCheck={false} rightSection={field.unit && <span className="field-unit">{context.t(field.unit)}</span>}
    rightSectionWidth={field.unit ? Math.max(40, context.t(field.unit).length * 9 + 18) : undefined}
    onFocus={(event) => { if (isExample && !field.kind.startsWith('date')) event.currentTarget.select(); }}
    onChange={(event) => onChange(event.currentTarget.value)} />;
}
