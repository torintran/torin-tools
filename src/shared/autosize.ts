/**
 * Above this many characters a read-only output skips autosize and shows `maxRows` rows.
 * Mantine's autosize copies the whole value into a hidden textarea and measures it on every render,
 * which took seconds per keystroke with a 2 MB output. Text this long already fills `maxRows`.
 */
export const autosizeLimit = 20_000;

/** Autosize props for a read-only output: it never has focus, so swapping the element is safe. */
export function outputRows(value: string, minRows: number, maxRows: number) {
  return value.length > autosizeLimit ? { rows: maxRows } : { autosize: true, minRows, maxRows };
}
