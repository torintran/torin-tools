import type { FileContext } from '../file-tool/types.ts';
import { encode } from '../image/files.ts';
import { embedPicture, openPdf } from './document.ts';
import { drawPage, eachPage } from './render.ts';

type Drawn = Awaited<ReturnType<typeof drawPage>>;
/** A PDF whose pages are pictures of the original ones. Text can no longer be selected. */
export async function rasterize(file: File, dpi: number, quality: number, context: FileContext, change?: (drawn: Drawn, index: number) => void | Promise<void>) {
  const { PDFDocument } = await import('@cantoo/pdf-lib'), count = (await openPdf(file)).getPageCount(), target = await PDFDocument.create();
  await eachPage(Array.from({ length: count }, (_, index) => index), context, async (index) => {
    const drawn = await drawPage(file, index, dpi / 72);
    await change?.(drawn, index);
    const width = drawn.width * 72 / dpi, height = drawn.height * 72 / dpi;
    target.addPage([width, height]).drawImage(await embedPicture(target, await encode(drawn.canvas, 'jpeg', quality)), { x: 0, y: 0, width, height });
    // Frees the canvas now; browsers keep only so much canvas memory.
    drawn.canvas.width = drawn.canvas.height = 0;
  });
  return target;
}
