import type { FileContext, FileMode, Region } from '../../shared/file-tool/types.ts';
import { color, paint, range, select } from '../../shared/image/fields.ts';
import { drawFile, encode, imageTypes, makeCanvas } from '../../shared/image/files.ts';
import { contentBox } from '../../shared/image/filters.ts';
import { InputError, type Field } from '../../shared/quick-tool/types.ts';
import { embedPicture, makeStamp, openPdf, pdfFile, pdfStem, pdfTypes, visible } from '../../shared/pdf/document.ts';
import { pagePicture } from '../pdf-page-layout/modes.ts';

const page: Field = { id: 'page', kind: 'number', label: ['Page', 'Trang'], initial: '1', min: 1, hint: ['Areas on other pages are kept', 'Vùng trên các trang khác vẫn được giữ'] };
const isPdf = (file: File) => /\.pdf$/i.test(file.name) || file.type === 'application/pdf';
type Pdf = Awaited<ReturnType<typeof openPdf>>;
/** Page and visible box, in points, of every area drawn. */
const boxes = (document: Pdf, regions: readonly Region[]) => regions.map((area) => {
  const found = document.getPages()[(area.page ?? 1) - 1];
  if (!found) throw new InputError(`Page ${area.page} does not exist.`, `Không có trang ${area.page}.`);
  const { width, height } = visible(found);
  return { page: found, x: area.x * width, y: (1 - area.y - area.height) * height, width: area.width * width, height: area.height * height };
});
async function placePicture(document: Pdf, picture: Blob, regions: readonly Region[]) {
  const { degrees } = await import('@cantoo/pdf-lib'), image = await embedPicture(document, picture);
  for (const { page, ...box } of boxes(document, regions)) { const scale = Math.min(box.width / image.width, box.height / image.height), width = image.width * scale, height = image.height * scale; page.drawImage(image, { ...visible(page).at(box.x + (box.width - width) / 2, box.y + (box.height - height) / 2), width, height, rotate: degrees(visible(page).turn) }); }
}
/** A drawing without the empty space around it. */
async function trimmed(address: string) {
  const image = new Image();
  image.src = address;
  await image.decode();
  const { canvas, pen } = makeCanvas(image.naturalWidth, image.naturalHeight);
  pen.drawImage(image, 0, 0);
  const pixels = pen.getImageData(0, 0, canvas.width, canvas.height), box = contentBox(pixels, 0);
  if (!box) return;
  const made = makeCanvas(box.width, box.height);
  made.pen.drawImage(canvas, -box.left, -box.top);
  return encode(made.canvas, 'png');
}
const where = { note: ['Drag on the page to choose the place.', 'Kéo trên trang để chọn vị trí.'] as const };
const base = { accept: pdfTypes, pageField: 'page', picture: pagePicture } as const;
const first = (files: readonly File[]) => { const pdf = files.find(isPdf); if (!pdf) throw new InputError('Add a PDF file too.', 'Hãy thêm cả tệp PDF.'); return pdf; };

export const modes: readonly FileMode[] = [
  { ...base, id: 'sign-pdf', region: 'many', fields: [page, select('kind', ['Signature', 'Chữ ký'], [['draw', ['Draw it', 'Vẽ tay']], ['type', ['Type it', 'Gõ tên']]]), { id: 'name', kind: 'text', label: ['Your name, if you type it', 'Tên của bạn, nếu gõ'], optional: true }, color('color', ['Ink, if you type it', 'Màu mực, nếu gõ'], '#12233f'), { id: 'drawing', kind: 'drawing', label: ['Draw your signature here', 'Vẽ chữ ký ở đây'], optional: true }], async run([file], values, { regions }) {
    if (!regions.length) return where;
    let picture: Blob | undefined;
    if (values.kind === 'type' && values.name?.trim()) {
      const made = makeCanvas(1600, 400), face = 'italic 180px "Segoe Script", "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive';
      made.pen.font = face; made.pen.textBaseline = 'middle'; made.pen.fillStyle = paint(values.color); made.pen.fillText(values.name.trim(), 40, 200, 1520);
      picture = await trimmed(made.canvas.toDataURL());
    }
    if (values.kind === 'draw' && values.drawing) picture = await trimmed(values.drawing);
    if (!picture) return { note: values.kind === 'draw' ? ['Draw your signature in the box.', 'Hãy vẽ chữ ký vào ô.'] : ['Type your name.', 'Hãy gõ tên của bạn.'] };
    const document = await openPdf(file);
    await placePicture(document, picture, regions);
    return { files: [await pdfFile(document, pdfStem(file) + '-signed')], note: ['This puts a picture of your signature on the page. It is not a digital signature with a certificate.', 'Công cụ chèn hình chữ ký vào trang. Đây không phải chữ ký số có chứng thư.'] };
  } },
  { ...base, id: 'add-text-to-pdf', region: 'many', fields: [{ id: 'text', kind: 'area', label: ['Text', 'Nội dung'], example: ['Approved', 'Đã duyệt'] }, page, range('size', ['Text size', 'Cỡ chữ'], 14, 6, 72, 'pt'), color('color', ['Color', 'Màu'], '#12233f')], async run([file], values, { regions }) {
    if (!regions.length) return where;
    const document = await openPdf(file), stamp = await makeStamp(document, values.text.trimEnd(), { size: Number(values.size), color: paint(values.color) });
    // The text hangs from the top left corner of the area.
    for (const box of boxes(document, regions)) stamp.draw(box.page, box.x, box.y + box.height - stamp.height);
    return { files: [await pdfFile(document, pdfStem(file) + '-text')] };
  } },
  { ...base, id: 'add-image-to-pdf', accept: pdfTypes + ',' + imageTypes, min: 2, max: 2, region: 'many', hint: ['A PDF first, then a picture, logo or stamp.', 'PDF trước, rồi đến ảnh, logo hoặc con dấu.'], ordered: true, fields: [page], async run(files, _, { regions }) {
    const file = first(files), picture = files.find((item) => !isPdf(item));
    if (!picture) throw new InputError('Add a picture too.', 'Hãy thêm cả ảnh.');
    if (!isPdf(files[0])) throw new InputError('Move the PDF to the top of the list.', 'Hãy chuyển PDF lên đầu danh sách.');
    if (!regions.length) return where;
    const document = await openPdf(file);
    await placePicture(document, await encode((await drawFile(picture)).canvas, 'png'), regions);
    return { files: [await pdfFile(document, pdfStem(file) + '-image')] };
  } },
  { ...base, id: 'highlight-pdf', region: 'many', fields: [page, color('color', ['Color', 'Màu'], '#ffe14d')], async run([file], values, { regions }) {
    if (!regions.length) return where;
    const { BlendMode } = await import('@cantoo/pdf-lib'), { colorOf } = await import('../../shared/pdf/document.ts'), document = await openPdf(file);
    for (const { page, ...box } of boxes(document, regions)) { const a = visible(page).at(box.x, box.y), b = visible(page).at(box.x + box.width, box.y + box.height); page.drawRectangle({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y), color: colorOf(paint(values.color)), blendMode: BlendMode.Multiply }); }
    return { files: [await pdfFile(document, pdfStem(file) + '-highlighted')] };
  } },
  { ...base, id: 'redact-pdf', region: 'many', action: ['Redact', 'Che thông tin'], fields: [page, color('color', ['Cover color', 'Màu che'], '#000000'), select('dpi', ['Sharpness', 'Độ nét'], [['200', '200 DPI'], ['150', '150 DPI'], ['300', '300 DPI']])], async run([file], values, context: FileContext) {
    if (!context.regions.length) return where;
    const { rasterize } = await import('../../shared/pdf/raster.ts');
    // Every page becomes a picture: text, links or old versions of a page kept elsewhere in the file could give the secret away.
    return { files: [await pdfFile(await rasterize(file, Number(values.dpi), 88, context, ({ pen, width, height }, index) => { pen.fillStyle = paint(values.color); for (const area of context.regions) if ((area.page ?? 1) - 1 === index) pen.fillRect(Math.floor(area.x * width), Math.floor(area.y * height), Math.ceil(area.width * width) + 1, Math.ceil(area.height * height) + 1); }), pdfStem(file) + '-redacted')], note: ['Every page is now a picture, so nothing under the boxes is left in the file. Text can no longer be selected.', 'Mọi trang giờ là ảnh nên nội dung dưới vùng che không còn trong tệp. Không còn chọn được chữ.'] };
  } },
];
