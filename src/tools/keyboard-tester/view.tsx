import { Button, Paper } from '@mantine/core';
import { useState } from 'react';
import { useT } from '../../i18n/context.tsx';

const layout: readonly (readonly (readonly [code: string, label: string, width?: number])[])[] = [
  [['Escape', 'Esc'], ...Array.from({ length: 12 }, (_, index) => ['F' + (index + 1), 'F' + (index + 1)] as const)],
  [['Backquote', '`'], ...Array.from('1234567890', (digit) => ['Digit' + digit, digit] as const), ['Minus', '-'], ['Equal', '='], ['Backspace', '⌫', 2]],
  [['Tab', 'Tab', 1.5], ...Array.from('QWERTYUIOP', (key) => ['Key' + key, key] as const), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
  [['CapsLock', 'Caps', 1.75], ...Array.from('ASDFGHJKL', (key) => ['Key' + key, key] as const), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.25]],
  [['ShiftLeft', 'Shift', 2.25], ...Array.from('ZXCVBNM', (key) => ['Key' + key, key] as const), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.75]],
  [['ControlLeft', 'Ctrl', 1.25], ['MetaLeft', 'Win/⌘', 1.25], ['AltLeft', 'Alt', 1.25], ['Space', '', 5], ['AltRight', 'Alt', 1.25], ['MetaRight', 'Win/⌘', 1.25], ['ContextMenu', '☰', 1.25], ['ControlRight', 'Ctrl', 1.25]],
  [['Insert', 'Ins'], ['Home', 'Home'], ['PageUp', 'PgUp'], ['Delete', 'Del'], ['End', 'End'], ['PageDown', 'PgDn'], ['ArrowLeft', '←'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowRight', '→']],
];

export default function KeyboardTester() {
  const t = useT();
  const [down, setDown] = useState<ReadonlySet<string>>(new Set());
  const [tested, setTested] = useState<ReadonlySet<string>>(new Set());
  const [most, setMost] = useState(0);
  const [last, setLast] = useState<{ key: string; code: string; location: number; modifiers: string }>();
  // Escape is let through after it is recorded, so keyboard users can always leave with Escape then Tab.
  const [leaving, setLeaving] = useState(false);
  function press(event: React.KeyboardEvent) {
    if (event.key === 'Tab' && leaving) return;
    event.preventDefault();
    setLeaving(event.key === 'Escape');
    const next = new Set(down).add(event.code);
    setDown(next);
    setTested((current) => new Set(current).add(event.code));
    setMost((value) => Math.max(value, next.size));
    setLast({ key: event.key === ' ' ? 'Space' : event.key, code: event.code, location: event.location, modifiers: [event.ctrlKey && 'Ctrl', event.altKey && 'Alt', event.shiftKey && 'Shift', event.metaKey && 'Meta'].filter(Boolean).join(' + ') || '–' });
  }
  function release(event: React.KeyboardEvent) {
    // macOS sends no keyup for keys released while ⌘ is held.
    setDown((current) => event.key === 'Meta' ? new Set() : new Set([...current].filter((code) => code !== event.code)));
  }
  const known = new Set(layout.flat().map(([code]) => code));
  const others = [...tested].filter((code) => !known.has(code));
  return <Paper className="panel">
    <div className="keyboard" tabIndex={0} role="application" aria-label={t('keyboardTester.area')} aria-describedby="keyboard-hint"
      onKeyDown={press} onKeyUp={release} onBlur={() => { setDown(new Set()); setLeaving(false); }}>
      <p className="hint" id="keyboard-hint">{t('keyboardTester.hint')}</p>
      {layout.map((row, index) => <div className="keyboard-row" key={index} aria-hidden="true">{row.map(([code, label, width]) =>
        <span key={code} data-code={code} className={'keyboard-key' + (down.has(code) ? ' is-down' : tested.has(code) ? ' is-tested' : '')} style={{ flexGrow: width ?? 1, flexBasis: (width ?? 1) * 24 }}>{label}</span>)}</div>)}
    </div>
    <div role="status"><dl className="result-tiles">
      <div><dt>key</dt><dd>{last?.key ?? '–'}</dd></div><div><dt>code</dt><dd>{last?.code ?? '–'}</dd></div>
      <div><dt>{t('keyboardTester.modifiers')}</dt><dd>{last?.modifiers ?? '–'}</dd></div><div><dt>location</dt><dd>{last?.location ?? '–'}</dd></div>
      <div><dt>{t('keyboardTester.tested')}</dt><dd>{tested.size}</dd></div><div><dt>{t('keyboardTester.most')}</dt><dd>{most}</dd></div>
    </dl></div>
    {others.length > 0 && <p className="hint">{t('keyboardTester.others')}: {others.join(', ')}</p>}
    <div className="actions"><Button type="button" variant="default" disabled={!tested.size} onClick={() => { setTested(new Set()); setDown(new Set()); setMost(0); setLast(undefined); }}>{t('stopwatch.reset')}</Button></div>
  </Paper>;
}
