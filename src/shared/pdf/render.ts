import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from 'pdfjs-dist';
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker';
import type { FileContext } from '../file-tool/types.ts';
import { makeCanvas } from '../image/files.ts';
import { InputError } from '../quick-tool/types.ts';

// Character maps, base fonts and image decoders that scripts/pwa.mjs copies next to the app's assets.
const data = new URL(['..', 'pdfjs', ''].join('/'), import.meta.url).href;
const opened = new WeakMap<File, Promise<PDFDocumentProxy>>();

/** Opens a PDF for reading and drawing, once per file. */
export function readPdf(file: File): Promise<PDFDocumentProxy> {
  let found = opened.get(file);
  if (!found) {
    GlobalWorkerOptions.workerPort ??= new PdfWorker();
    found = file.arrayBuffer().then((bytes) => getDocument({ data: new Uint8Array(bytes), cMapUrl: data + 'cmaps/', standardFontDataUrl: data + 'fonts/', wasmUrl: data + 'wasm/', useWasm: false, useWorkerFetch: false, stopAtErrors: false }).promise).catch((error: Error) => {
      if (error.name === 'PasswordException') throw new InputError(`“${file.name}” is protected. Remove the password with Unlock PDF first.`, `“${file.name}” đang được bảo vệ. Hãy gỡ mật khẩu bằng Mở khóa PDF trước.`);
      throw new InputError(`“${file.name}” is not a PDF, or it is damaged.`, `“${file.name}” không phải PDF hoặc đã bị hỏng.`);
    });
    opened.set(file, found);
    found.catch(() => opened.delete(file));
  }
  return found;
}
/** Draws a page. `scale` is 1 for 72 pixels to the inch. `index` counts from 0. */
export async function drawPage(file: File, index: number, scale: number, background?: string) {
  const page = await (await readPdf(file)).getPage(index + 1), viewport = page.getViewport({ scale }), made = makeCanvas(viewport.width, viewport.height);
  await page.render({ canvas: made.canvas, viewport, ...(background ? { background } : {}) }).promise;
  page.cleanup();
  return made;
}
export type Line = { text: string; size: number; gap: boolean };
/** Text of a page line by line. `gap` marks a line that starts after extra space. */
export async function pageLines(document: PDFDocumentProxy, index: number): Promise<Line[]> {
  const page = await document.getPage(index + 1), { items } = await page.getTextContent(), lines: Line[] = [];
  let text = '', size = 0, y: number | undefined, last: number | undefined, end = 0;
  const finish = () => { if (text.trim()) { lines.push({ text: text.replace(/[\s\p{Cc}]+/gu, ' ').trim(), size, gap: last !== undefined && y !== undefined && Math.abs(last - y) > size * 1.7 }); last = y; } text = ''; size = 0; y = undefined; };
  for (const item of items) {
    if (!('str' in item)) continue;
    const height = Math.hypot(item.transform[2], item.transform[3]) || item.height;
    if (y !== undefined && Math.abs(item.transform[5] - y) > Math.max(2, height * .6)) finish();
    // Words placed one by one have no space between them in the file.
    if (text && item.str && !/\s$/.test(text) && !/^\s/.test(item.str) && item.transform[4] - end > height * .2) text += ' ';
    if (item.str.trim()) { y ??= item.transform[5]; size = Math.max(size, height); end = item.transform[4] + item.width; }
    text += item.str;
    if (item.hasEOL) finish();
  }
  finish();
  page.cleanup();
  return lines;
}
/** Runs over pages with progress, stopping when the user changes something. */
export async function eachPage<T>(indices: readonly number[], context: Pick<FileContext, 'check' | 'progress'>, work: (index: number, at: number) => Promise<T>) {
  const results: T[] = [];
  for (const [at, index] of indices.entries()) { context.progress(at / indices.length); results.push(await work(index, at)); context.check(); }
  return results;
}
