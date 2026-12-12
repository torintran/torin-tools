import { useState, type ClipboardEvent, type FocusEvent } from 'react';
import { useT } from '../i18n/context.tsx';

/** Tools whose example the user cleared in this page session. Memory only: never written to storage. */
const dismissed = new Set<string>();

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Input state that starts with a valid example so a tool shows a result on first view.
 * While the example is shown, focusing the field selects it and a paste replaces it whole,
 * so users never have to clear the example before pasting their own data. Clear empties the field
 * and keeps it empty when the user comes back to the tool in the same page session.
 * `sample` may change with the tool's mode or locale; the field follows it until the user edits.
 */
export function useSampleInput(key: string, sample: string) {
  const t = useT();
  const [state, setState] = useState(() => ({ isSample: !dismissed.has(key), own: '' }));
  const value = state.isSample ? sample : state.own;

  function set(next: string) { setState({ isSample: false, own: next }); }

  return {
    value,
    isSample: state.isSample && value !== '',
    set,
    clear() { dismissed.add(key); set(''); },
    /**
     * Props for the field that holds the example. `onReplace` runs when a paste replaces the example.
     * Pass the field's own `description` here instead of on the field, so the example hint joins it.
     */
    fieldProps(onReplace?: () => void, description?: string) {
      if (!state.isSample || !value) return description ? { description } : {};
      return {
        description: description ? description + ' ' + t('common.sampleHint') : t('common.sampleHint'),
        onFocus(event: FocusEvent<Field>) {
          const field = event.currentTarget;
          // After the click that focused the field, so the caret placement does not undo the selection.
          setTimeout(() => { if (document.activeElement === field) field.select(); }, 0);
        },
        onPaste(event: ClipboardEvent<Field>) {
          const text = event.clipboardData.getData('text');
          if (!text) return;
          event.preventDefault();
          set(text);
          onReplace?.();
        },
      };
    },
  };
}

/** For tests: forget cleared examples. */
export function resetSampleInputs() { dismissed.clear(); }
