import { useState, type ClipboardEvent, type FocusEvent } from 'react';

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * Input state for a tool that works on the user's own data. The field starts empty so users can paste
 * straight away; `loadExample()` (wired to `ExampleButton`) fills in a valid example on request.
 * While the example is shown, focusing the field selects it and a paste replaces it whole.
 * `example` may change with the tool's mode or locale; a loaded example follows it until the user edits.
 */
export function useToolInput(example: string) {
  const [state, setState] = useState({ isExample: false, own: '' });
  const value = state.isExample ? example : state.own;

  function set(next: string) { setState({ isExample: false, own: next }); }

  return {
    value,
    /** True while the field shows the loaded example: examples are never saved to history. */
    isExample: state.isExample && value !== '',
    set,
    clear() { set(''); },
    loadExample() { setState({ isExample: true, own: '' }); },
    /** Props for the field: select-on-focus and paste-replace while the example is shown. */
    fieldProps(onReplace?: () => void) {
      if (!state.isExample || !value) return {};
      return {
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
