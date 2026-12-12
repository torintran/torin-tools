import '@mantine/core/styles/ColorPicker.css';
import '@mantine/core/styles/ColorSwatch.css';
import { Button, ColorPicker, Paper, TextInput } from '@mantine/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ToolViewProps } from '../../app/tool.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { randomBytes } from '../../shared/secure-random.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError, ToolWarning, useFieldError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useClipboard } from '../../shared/use-clipboard.ts';
import { ValueRows } from '../../shared/value-rows.tsx';
import { ColorInputError, contrastLevel, contrastRatio, formatColor, parseColor, type ParsedColor } from './color.ts';

const white = { r: 1, g: 1, b: 1 };
const black = { r: 0, g: 0, b: 0 };
/** A random opaque sRGB color as #RRGGBB. */
function randomHex() {
  return '#' + Array.from(randomBytes(3), (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

const formats = ['hex', 'rgb', 'hsl', 'hwb', 'oklch', 'cmyk'] as const;

export default function ColorConverter({ recordActivity }: ToolViewProps) {
  const t = useT();
  const [input, setInput] = useState('#1E6F5C');
  const [last, setLast] = useState<ParsedColor>(() => parseColor('#1E6F5C'));
  const clipboard = useClipboard();
  const recorded = useRef(false);
  const recordRef = useRef(recordActivity);
  recordRef.current = recordActivity;

  const parsed = useMemo(() => {
    try { return { color: parseColor(input) }; } catch (error) { if (error instanceof ColorInputError) return { error }; throw error; }
  }, [input]);
  const current = parsed.color ?? last;
  useEffect(() => { if (parsed.color) setLast(parsed.color); }, [parsed.color]);
  useEffect(() => {
    if (parsed.color && input !== '#1E6F5C' && !recorded.current) { recorded.current = true; recordRef.current('convert'); }
  }, [parsed.color, input]);

  const field = useFieldError(Boolean(parsed.error && parsed.error.code !== 'empty'));
  const output = formatColor(current.color);
  const rows = formats.map((format) => ({ id: format, label: t(('color.format.' + format) as MessageKey), value: parsed.color ? output[format] : '' }));
  const css = parsed.color ? formats.filter((format) => format !== 'cmyk').map((format) => 'color: ' + output[format] + ';').join('\n') : '';
  const contrasts = [
    { id: 'white', background: '#FFFFFF', ratio: contrastRatio(current.color, white) },
    { id: 'black', background: '#000000', ratio: contrastRatio(current.color, black) },
  ];

  return <Paper component="form" className="panel" autoComplete="off" onSubmit={(event) => event.preventDefault()}>
    <ToolNote>{t('color.note')}</ToolNote>
    <div className="color-layout">
      <div className="color-input">
        <TextInput label={t('color.input')} description={t('color.inputHint')} value={input} maxLength={120}
          spellCheck={false} autoCapitalize="off" autoCorrect="off" classNames={{ input: 'mono-input' }}
          leftSection={<span className="color-chip" style={{ background: output.hex }} aria-hidden="true" />}
          {...field.inputProps} onChange={(event) => { setInput(event.currentTarget.value); clipboard.reset(); }} />
        {parsed.error && parsed.error.code !== 'empty' && <ToolError id={field.errorId} live message={t('color.error.invalid')}
          hint={t('color.error.hint')} />}
        <ColorPicker className="color-picker" format="hexa" value={output.hex.length === 9 ? output.hex : output.hex + 'FF'}
          fullWidth saturationLabel={t('color.saturation')} hueLabel={t('color.hue')} alphaLabel={t('color.alpha')}
          onChange={(value) => { setInput(value.toUpperCase().replace(/^(#[0-9A-F]{6})FF$/, '$1')); clipboard.reset(); }} />
      </div>
      <div className="color-preview" style={{ background: output.hex }} role="img" aria-label={t('color.preview', { color: output.hex })} />
    </div>
    {parsed.color?.clipped && <ToolWarning>{t('color.clipped')}</ToolWarning>}
    <ValueRows rows={rows} label={t('color.results')} clipboard={clipboard} />
    <section aria-labelledby="color-contrast-title">
      <h2 id="color-contrast-title" className="section-label">{t('color.contrast')}</h2>
      <ul className="color-contrast">
        {contrasts.map(({ id, background, ratio }) => {
          const level = contrastLevel(ratio);
          return <li key={id}>
            {/* An SVG sample, so accessibility checkers do not grade the demo text itself. */}
            <svg className="color-sample" viewBox="0 0 44 32" aria-hidden="true">
              <rect width="44" height="32" rx="6" fill={background} />
              <text x="22" y="21" textAnchor="middle" fill={output.hex.slice(0, 7)}>Aa</text>
            </svg>
            <span>{t(('color.on.' + id) as MessageKey)}: <strong>{ratio.toFixed(2)}:1</strong> · {t(('color.level.' + level) as MessageKey)}</span>
          </li>;
        })}
      </ul>
      {current.color.alpha < 1 && <p className="hint">{t('color.alphaContrast')}</p>}
    </section>
    <ToolActions copyValue={css} copyLabel={t('color.copyCss')} clipboard={clipboard}
      onClear={() => { setInput(''); clipboard.reset(); }} clearDisabled={!input}>
      <Button type="button" onClick={() => { setInput(randomHex()); clipboard.reset(); }}>{t('color.random')}</Button>
    </ToolActions>
  </Paper>;
}
