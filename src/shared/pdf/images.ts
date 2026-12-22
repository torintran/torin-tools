import { decodePDFRawStream, PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, type PDFDocument, type PDFRef } from '@cantoo/pdf-lib';
import { makeCanvas } from '../image/files.ts';

const key = (name: string) => PDFName.of(name);
export type Picture = { ref: PDFRef; stream: PDFRawStream; width: number; height: number; /** The JPEG file, or the pixels still packed with zlib. */ bytes: () => Uint8Array; kind: 'jpeg' | 'raw' | 'other'; channels: number; predictor: number };

/** Pictures stored in a PDF, with what is needed to read them. */
export function pictures(document: PDFDocument): Picture[] {
  const { context } = document, found: Picture[] = [];
  for (const [ref, stream] of context.enumerateIndirectObjects()) {
    if (!(stream instanceof PDFRawStream) || stream.dict.lookup(key('Subtype')) !== key('Image')) continue;
    const { dict } = stream, number = (name: string) => { const value = dict.lookup(key(name)); return value instanceof PDFNumber ? value.asNumber() : 0; };
    if (dict.lookup(key('ImageMask'))?.toString() === 'true') continue;
    let filter = dict.lookup(key('Filter'));
    let bytes = () => stream.contents;
    if (filter instanceof PDFArray) {
      const outer = filter.asArray().slice(0, -1);
      filter = filter.size() ? filter.lookup(filter.size() - 1) : undefined;
      // Some writers wrap pictures in text, such as ASCII85, or compress a JPEG once more.
      if (outer.length) bytes = () => decodePDFRawStream(PDFRawStream.of(context.obj({ Filter: context.obj(outer) }) as PDFDict, stream.contents)).decode();
    }
    let space = dict.lookup(key('ColorSpace')), channels = 0;
    if (space instanceof PDFArray && space.lookup(0) === key('ICCBased')) { const profile = space.lookup(1); const n = profile instanceof PDFRawStream ? profile.dict.lookup(key('N')) : undefined; channels = n instanceof PDFNumber ? n.asNumber() : 0; space = undefined; }
    if (space === key('DeviceRGB')) channels = 3;
    if (space === key('DeviceGray')) channels = 1;
    let parameters = dict.lookup(key('DecodeParms'));
    if (parameters instanceof PDFArray) parameters = parameters.size() ? parameters.lookup(parameters.size() - 1) : undefined;
    const setting = (name: string, usual: number) => { const value = parameters instanceof PDFDict ? parameters.lookup(key(name)) : undefined; return value instanceof PDFNumber ? value.asNumber() : usual; };
    const predictor = setting('Predictor', 1), simple = (channels === 1 || channels === 3) && !dict.has(key('Decode')), deep = number('BitsPerComponent') === 8;
    const readable = predictor === 1 || (predictor >= 10 && setting('Colors', 1) === channels && setting('Columns', 1) === number('Width') && setting('BitsPerComponent', 8) === 8);
    found.push({ ref, stream, bytes, width: number('Width'), height: number('Height'), channels, predictor, kind: filter === key('DCTDecode') && simple ? 'jpeg' : filter === key('FlateDecode') && simple && deep && readable ? 'raw' : 'other' });
  }
  return found;
}
/** Undoes the PNG row filters that PDF writers use before compressing. */
export function undoPredictor(data: Uint8Array, row: number, step: number) {
  const height = Math.floor(data.length / (row + 1)), result = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) {
    const type = data[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const at = y * row + x, left = x >= step ? result[at - step] : 0, up = y ? result[at - row] : 0, corner = y && x >= step ? result[at - row - step] : 0;
      let add = 0;
      if (type === 1) add = left;
      if (type === 2) add = up;
      if (type === 3) add = left + up >> 1;
      if (type === 4) { const guess = left + up - corner, a = Math.abs(guess - left), b = Math.abs(guess - up), c = Math.abs(guess - corner); add = a <= b && a <= c ? left : b <= c ? up : corner; }
      result[at] = data[y * (row + 1) + 1 + x] + add;
    }
  }
  return result;
}
export async function drawPicture({ bytes, width, height, kind, channels, predictor }: Picture) {
  const made = makeCanvas(width, height);
  if (kind === 'jpeg') {
    const bitmap = await createImageBitmap(new Blob([bytes() as BlobPart], { type: 'image/jpeg' }), { imageOrientation: 'none' });
    made.pen.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return made;
  }
  const { unzlibSync } = await import('fflate');
  let data: Uint8Array = unzlibSync(bytes());
  if (predictor >= 10) data = undoPredictor(data, width * channels, channels);
  const image = made.pen.createImageData(width, height);
  for (let index = 0; index < width * height; index++) { for (let channel = 0; channel < 3; channel++) image.data[index * 4 + channel] = data[index * channels + (channels === 3 ? channel : 0)]; image.data[index * 4 + 3] = 255; }
  made.pen.putImageData(image, 0, 0);
  return made;
}
/** Puts a smaller JPEG in place of a picture. Its transparency mask, if any, stays. */
export function replacePicture(document: PDFDocument, { ref, stream }: Picture, bytes: Uint8Array, width: number, height: number) {
  const dict = stream.dict.clone(document.context);
  for (const [name, value] of [['Width', PDFNumber.of(width)], ['Height', PDFNumber.of(height)], ['BitsPerComponent', PDFNumber.of(8)], ['ColorSpace', key('DeviceRGB')], ['Filter', key('DCTDecode')], ['Length', PDFNumber.of(bytes.length)]] as const) dict.set(key(name), value);
  dict.delete(key('DecodeParms'));
  document.context.assign(ref, PDFRawStream.of(dict, bytes));
}
