import { degrees, EncryptedPDFError, PDFDict, PDFDocument, PDFInvalidObject, PDFName, PDFRawStream, PDFRef, rgb, StandardFonts, type PDFEmbeddedPage, type PDFFont, type PDFImage, type PDFPage } from '@cantoo/pdf-lib';
import type { OutputFile } from '../file-tool/types.ts';
import { InputError } from '../quick-tool/types.ts';

export const pdfTypes = '.pdf,application/pdf';
/** Removes PDF from a name so a suffix can be added. */
export const pdfStem = (file: { name: string }) => file.name.replace(/\.pdf$/i, '');

export async function openPdf(file: File, password?: string): Promise<PDFDocument> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    if (password === undefined) return await PDFDocument.load(bytes, { updateMetadata: false });
    const [locked, open] = [await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }), await PDFDocument.load(bytes, { password, updateMetadata: false })];
    if (!locked.isEncrypted) throw new InputError('This PDF has no password.', 'PDF này không có mật khẩu.');
    // The library loses the document information, and keeps the lock's own objects, which would make other
    // readers ask for the password again.
    const { Info: info, Encrypt: lock } = locked.context.trailerInfo;
    if (info instanceof PDFRef && open.context.lookup(info) instanceof PDFDict) open.context.trailerInfo.Info = info;
    for (const [ref, object] of open.context.enumerateIndirectObjects()) {
      const type = object instanceof PDFRawStream ? object.dict.get(PDFName.of('Type')) : undefined;
      if (ref === lock || object instanceof PDFInvalidObject || type === PDFName.of('ObjStm') || type === PDFName.of('XRef')) open.context.delete(ref);
    }
    delete open.context.trailerInfo.Encrypt;
    return open;
  } catch (error) {
    if (error instanceof InputError) throw error;
    if (error instanceof EncryptedPDFError || /is encrypted/.test(String(error))) throw new InputError(`“${file.name}” is protected. Remove the password with Unlock PDF first.`, `“${file.name}” đang được bảo vệ. Hãy gỡ mật khẩu bằng Mở khóa PDF trước.`);
    if (/password/i.test(String(error))) throw new InputError('Wrong password.', 'Sai mật khẩu.');
    throw new InputError(`“${file.name}” is not a PDF, or it is damaged.`, `“${file.name}” không phải PDF hoặc đã bị hỏng.`);
  }
}
export async function pdfFile(document: PDFDocument, name: string, before?: number): Promise<OutputFile> {
  const bytes = await document.save();
  return { name: name + '.pdf', blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), before };
}
/** A new document with these pages only. Everything the pages do not use is left behind. */
export async function takePages(source: PDFDocument, indices: readonly number[]) {
  if (!indices.length) throw new InputError('No pages would be left.', 'Sẽ không còn trang nào.');
  const target = await PDFDocument.create({ updateMetadata: false });
  for (const page of await target.copyPages(source, [...indices])) target.addPage(page);
  return target;
}

/** A page as the reader sees it: its crop box, turned upright. */
export function visible(page: PDFPage) {
  const box = page.getCropBox(), turn = (page.getRotation().angle % 360 + 360) % 360, sideways = turn % 180 === 90;
  const [width, height] = sideways ? [box.height, box.width] : [box.width, box.height];
  return {
    width, height, turn, box,
    /** Page coordinates of a point measured from the visible bottom left corner. */
    at(x: number, y: number) {
      const [ux, uy] = turn === 90 ? [box.width - y, x] : turn === 180 ? [box.width - x, box.height - y] : turn === 270 ? [y, box.height - x] : [x, y];
      return { x: box.x + ux, y: box.y + uy };
    },
  };
}
export const colorOf = (hex: string) => { const full = hex.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), value = parseInt(full, 16) || 0; return rgb((value >> 16) / 255, (value >> 8 & 255) / 255, (value & 255) / 255); };

export type Stamp = { width: number; height: number; draw: (page: PDFPage, x: number, y: number, options?: { angle?: number; opacity?: number }) => void };
/**
 * Text to place on pages, measured from the visible bottom left corner. Letters outside the built-in font,
 * such as Vietnamese or Chinese, are drawn by the browser and placed as a sharp picture.
 */
export async function makeStamp(document: PDFDocument, text: string, { size, color, bold = false, family = 'system-ui, sans-serif' }: { size: number; color: string; bold?: boolean; family?: string }, cache = new Map<string, PDFFont>()): Promise<Stamp> {
  const name = bold ? StandardFonts.HelveticaBold : StandardFonts.Helvetica;
  const font = cache.get(name) ?? await document.embedFont(name), lines = text.split('\n');
  cache.set(name, font);
  // The library prints a question mark for a letter the font lacks, so letters are checked first.
  const known = new Set(font.getCharacterSet()), plain = family === 'system-ui, sans-serif' && lines.every((line) => [...line].every((letter) => known.has(letter.codePointAt(0)!)));
  const leading = size * 1.25, turned = (page: PDFPage, angle: number) => degrees(visible(page).turn + angle);
  if (plain) {
    const width = Math.max(...lines.map((line) => font.widthOfTextAtSize(line, size)));
    return { width, height: leading * lines.length, draw(page, x, y, { angle = 0, opacity = 1 } = {}) {
      const radians = angle * Math.PI / 180;
      lines.forEach((line, index) => {
        const up = leading * (lines.length - 1 - index) + size * .28, spot = visible(page).at(x - Math.sin(radians) * up, y + Math.cos(radians) * up);
        page.drawText(line, { ...spot, size, font, color: colorOf(color), opacity, rotate: turned(page, angle) });
      });
    } };
  }
  const scale = Math.min(4, 4000 / (size * Math.max(...lines.map(({ length }) => length || 1)))), canvas = window.document.createElement('canvas'), pen = canvas.getContext('2d')!, face = `${bold ? 700 : 400} ${size * scale}px ${family}`;
  pen.font = face;
  const width = Math.max(...lines.map((line) => pen.measureText(line).width)) / scale + size * .3, height = leading * lines.length;
  canvas.width = Math.ceil(width * scale); canvas.height = Math.ceil(height * scale);
  pen.font = face; pen.fillStyle = color; pen.textBaseline = 'middle';
  lines.forEach((line, index) => pen.fillText(line, size * .15 * scale, (index + .5) * leading * scale));
  const image = await document.embedPng(canvas.toDataURL('image/png'));
  return { width, height, draw: (page, x, y, { angle = 0, opacity = 1 } = {}) => page.drawImage(image, { ...visible(page).at(x, y), width, height, opacity, rotate: turned(page, angle) }) };
}
export async function embedPicture(document: PDFDocument, file: Blob): Promise<PDFImage> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return bytes[0] === 0xff ? document.embedJpg(bytes) : document.embedPng(bytes);
}
/** Draws an embedded page upright and as large as fits, centred in a box. */
export function placePage(target: PDFPage, page: PDFEmbeddedPage, turn: number, box: { x: number; y: number; width: number; height: number }, fill = 1) {
  const sideways = turn % 180 === 90, [w, h] = sideways ? [page.height, page.width] : [page.width, page.height], scale = Math.min(box.width / w, box.height / h) * fill;
  const x = box.x + (box.width - w * scale) / 2, y = box.y + (box.height - h * scale) / 2;
  const [dx, dy] = turn === 90 ? [0, h * scale] : turn === 180 ? [w * scale, h * scale] : turn === 270 ? [w * scale, 0] : [0, 0];
  target.drawPage(page, { x: x + dx, y: y + dy, xScale: scale, yScale: scale, rotate: degrees(-turn) });
  return { x, y, width: w * scale, height: h * scale };
}
/** Embeds pages by their crop box. Blank pages have no content to embed, so they stay undefined. */
export async function embedAll(target: PDFDocument, pages: readonly PDFPage[]) {
  const result: (PDFEmbeddedPage | undefined)[] = [];
  for (const page of pages) {
    const { x, y, width, height } = page.getCropBox();
    result.push(page.node.Contents() ? await target.embedPage(page, { left: x, bottom: y, right: x + width, top: y + height }) : undefined);
  }
  return result;
}
export const papers = { a4: [595.28, 841.89], letter: [612, 792], a3: [841.89, 1190.55], a5: [419.53, 595.28], legal: [612, 1008] } as const;
export const paperOptions = [['a4', 'A4'], ['letter', 'Letter'], ['a3', 'A3'], ['a5', 'A5'], ['legal', 'Legal']] as const;
