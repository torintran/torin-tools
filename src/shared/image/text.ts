export const fonts = [
  ['sans', ['Sans serif', 'Không chân'], 'system-ui, sans-serif'], ['serif', ['Serif', 'Có chân'], 'Georgia, "Times New Roman", serif'],
  ['mono', ['Monospace', 'Đơn cách'], 'ui-monospace, Consolas, monospace'], ['impact', 'Impact', 'Impact, "Arial Narrow Bold", "Be Vietnam Pro", sans-serif'],
] as const;
export const fontFamily = (id: string) => (fonts.find(([font]) => font === id) ?? fonts[0])[2];

/** Breaks text to a width in pixels; line breaks the user typed are kept. */
export function wrap(pen: CanvasRenderingContext2D, text: string, width: number) {
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.split(' ')) {
      const longer = line ? line + ' ' + word : word;
      if (line && pen.measureText(longer).width > width) { lines.push(line); line = word; } else line = longer;
    }
    return [...lines, line];
  });
}
