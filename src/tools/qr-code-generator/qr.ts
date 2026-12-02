import { encode } from 'uqr';

/**
 * QR codes (ISO/IEC 18004) with uqr. Text is encoded as UTF-8 bytes, so Vietnamese and emoji work in
 * any scanner that reads UTF-8 (all current phone cameras do).
 */
export type Ecc = 'L' | 'M' | 'Q' | 'H';
export const eccLevels: Ecc[] = ['L', 'M', 'Q', 'H'];
/** Byte-mode capacity of version 40 for each level (ISO/IEC 18004 capacity table). */
export const maxBytes: Record<Ecc, number> = { L: 2953, M: 2331, Q: 1663, H: 1273 };

export class QrInputError extends Error {
  constructor(readonly code: 'empty' | 'tooLong', readonly bytes = 0, readonly max = 0) { super(code); this.name = 'QrInputError'; }
}

export type QrMatrix = { modules: boolean[][]; size: number; version: number };

export function makeQr(text: string, ecc: Ecc): QrMatrix {
  if (!text) throw new QrInputError('empty');
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > maxBytes[ecc]) throw new QrInputError('tooLong', bytes, maxBytes[ecc]);
  // uqr picks numeric or alphanumeric mode when the text allows, which only makes the code smaller.
  const result = encode(text, { ecc, border: 0 });
  return { modules: result.data, size: result.size, version: result.version };
}

/** One SVG path for all dark modules, shifted by `margin` modules of quiet zone. */
export function qrPath(qr: QrMatrix, margin: number) {
  let path = '';
  qr.modules.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) { x++; continue; }
      let end = x;
      while (end < row.length && row[end]) end++;
      path += 'M' + (x + margin) + ' ' + (y + margin) + 'h' + (end - x) + 'v1h' + (x - end) + 'z';
      x = end;
    }
  });
  return path;
}

/** A standalone SVG file with crisp edges. */
export function qrSvg(qr: QrMatrix, { margin, foreground, background, pixels }: { margin: number; foreground: string; background: string; pixels: number }) {
  const total = qr.size + margin * 2;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + pixels + '" height="' + pixels + '" viewBox="0 0 ' + total + ' ' + total
    + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + background + '"/><path fill="' + foreground + '" d="' + qrPath(qr, margin) + '"/></svg>\n';
}

/** Draws the code on a canvas at `pixels` × `pixels`, scaling whole modules so edges stay sharp. */
export function drawQr(canvas: HTMLCanvasElement, qr: QrMatrix, { margin, foreground, background, pixels }: { margin: number; foreground: string; background: string; pixels: number }) {
  const total = qr.size + margin * 2;
  canvas.width = pixels;
  canvas.height = pixels;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.fillStyle = background;
  context.fillRect(0, 0, pixels, pixels);
  context.fillStyle = foreground;
  const scale = pixels / total;
  qr.modules.forEach((row, y) => row.forEach((dark, x) => {
    if (!dark) return;
    const left = Math.round((x + margin) * scale);
    const top = Math.round((y + margin) * scale);
    context.fillRect(left, top, Math.round((x + margin + 1) * scale) - left, Math.round((y + margin + 1) * scale) - top);
  }));
}
