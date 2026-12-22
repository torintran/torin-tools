/** Text made safe for SVG markup. */
export const escapeSvg = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

let canvas: CanvasRenderingContext2D | null | undefined;
/** Width of a line in pixels; a rough estimate where there is no canvas (unit tests). */
export function textWidth(text: string, font: string, size: number) {
  canvas ??= typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!canvas) return [...text].length * size * .55;
  canvas.font = font;
  return canvas.measureText(text).width;
}

/** Breaks text into lines, since SVG does not. Words longer than a line are cut; text past `most` lines ends with "…". */
export function wrapText(text: string, width: number, font: string, size: number, most = 100): string[] {
  const fits = (line: string) => textWidth(line, font, size) <= width, lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = '';
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && fits(line + ' ' + word)) { line += ' ' + word; continue; }
      if (line) lines.push(line);
      while (!fits(word)) {
        const letters = [...word];
        let count = letters.length - 1;
        while (count > 1 && !fits(letters.slice(0, count).join(''))) count--;
        if (count < 1) break;
        lines.push(letters.slice(0, count).join(''));
        word = letters.slice(count).join('');
      }
      line = word;
      if (lines.length > most) break;
    }
    if (line) lines.push(line);
    if (lines.length > most) break;
  }
  if (lines.length <= most) return lines;
  let last = lines[most - 1];
  while (last && !fits(last + '…')) last = [...last].slice(0, -1).join('');
  return [...lines.slice(0, most - 1), last.trimEnd() + '…'];
}
